import { FORMATIONS, getEffectiveOverall } from '../data/formations';
import {
  Club,
  Fixture,
  MatchEvent,
  MatchPlayerRating,
  MatchStats,
  Player,
  Position,
  Tactics,
} from '../types/game';

export interface TeamStrengthBreakdown {
  attack: number;
  midfield: number;
  defense: number;
  goalkeeping: number;
  overall: number;
}

export function calculateTeamStrength(
  club: Club,
  players: Record<string, Player>,
  activeLineupIds?: string[],
  liveStamina?: Record<string, number>,
  sentOffIds?: Set<string>
): TeamStrengthBreakdown {
  const slots = FORMATIONS[club.tactics.formation];
  const lineup = activeLineupIds ?? club.startingXIIds;

  let gkSum = 0;
  let gkCount = 0;
  let defSum = 0;
  let defCount = 0;
  let midSum = 0;
  let midCount = 0;
  let fwdSum = 0;
  let fwdCount = 0;

  slots.forEach((slot, idx) => {
    const pid = lineup[idx];
    const p = pid ? players[pid] : undefined;
    if (!p || (sentOffIds && sentOffIds.has(p.id))) return;

    const effectiveOvr = getEffectiveOverall(p, slot.role, slot.label);
    const cond = liveStamina ? (liveStamina[p.id] ?? p.condition) : p.condition;
    const condFactor = 0.72 + (cond / 100) * 0.28;
    const moraleFactor = 0.92 + (p.morale / 100) * 0.12;
    const eff = effectiveOvr * condFactor * moraleFactor;

    if (slot.role === 'GK') {
      gkSum += (p.attributes.goalkeeping * 0.65 + eff * 0.35);
      gkCount++;
    } else if (slot.role === 'DEF') {
      defSum += (eff * 0.65 + p.attributes.defending * 0.25 + p.attributes.physical * 0.1);
      defCount++;
    } else if (slot.role === 'MID') {
      midSum += (eff * 0.6 + p.attributes.passing * 0.25 + p.attributes.dribbling * 0.15);
      midCount++;
    } else {
      fwdSum += (eff * 0.6 + p.attributes.shooting * 0.25 + p.attributes.pace * 0.15);
      fwdCount++;
    }
  });

  // Penalize missing/red-carded players dynamically
  const missingPenalty = Math.max(0, 11 - (gkCount + defCount + midCount + fwdCount)) * 4.5;
  const goalkeeping = gkCount > 0 ? gkSum / gkCount : 45;
  const defense = Math.max(45, (defCount > 0 ? defSum / defCount : 55) - missingPenalty * 0.5);
  const midfield = Math.max(45, (midCount > 0 ? midSum / midCount : 55) - missingPenalty * 0.5);
  const attack = Math.max(45, (fwdCount > 0 ? fwdSum / fwdCount : 55) - missingPenalty * 0.4);

  // Tactical modifiers
  const t = club.tactics;
  const attBoost = (t.attackingMentality - 3) * 1.8 + (t.tempo - 3) * 0.8 + (t.width - 3) * 0.4;
  const defBoost = (3 - t.attackingMentality) * 1.5 + (t.defensiveApproach - 3) * 0.9 - Math.max(0, t.defensiveLine - 3) * 0.7;
  const midBoost = (t.pressing - 3) * 1.3 + (t.passingStyle - 3) * 0.9;

  return {
    attack: Math.round(attack + attBoost),
    midfield: Math.round(midfield + midBoost),
    defense: Math.round(defense + defBoost),
    goalkeeping: Math.round(goalkeeping),
    overall: Math.round((attack + midfield + defense + goalkeeping) / 4),
  };
}

export interface LiveMatchSession {
  fixtureId: string;
  homeClubId: string;
  awayClubId: string;
  minute: number;
  isFinished: boolean;
  isHalftimePause: boolean;
  homeGoals: number;
  awayGoals: number;
  homeLineup: string[];
  awayLineup: string[];
  homeBench: string[];
  awayBench: string[];
  homeSubsUsed: number;
  awaySubsUsed: number;
  homeTactics: Tactics;
  awayTactics: Tactics;
  stamina: Record<string, number>;
  yellowCards: Record<string, number>;
  redCards: Set<string>;
  injuredIds: Set<string>;
  subbedOutIds: Set<string>;
  pendingSubOutIds: Set<string>;
  userWindowBaseline: { clubId: string; lineup: string[]; subsUsed: number } | null;
  playerGoals: Record<string, number>;
  playerAssists: Record<string, number>;
  playerRatings: Record<string, number>;
  events: MatchEvent[];
  stats: MatchStats;
  homePossTicks: number;
  awayPossTicks: number;
  attendance: number;
}

function pickWeightedPlayer(
  lineupIds: string[],
  players: Record<string, Player>,
  redCards: Set<string>,
  weightFn: (p: Player, idx: number) => number
): Player | null {
  const candidates = lineupIds
    .map((id, idx) => ({ p: players[id], idx }))
    .filter(({ p }) => p && !redCards.has(p.id));
  if (candidates.length === 0) return null;

  const weights = candidates.map(({ p, idx }) => Math.max(0.1, weightFn(p, idx)));
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < candidates.length; i++) {
    r -= weights[i];
    if (r <= 0) return candidates[i].p;
  }
  return candidates[0].p;
}

export function createLiveMatchSession(
  fixture: Fixture,
  homeClub: Club,
  awayClub: Club,
  players: Record<string, Player>
): LiveMatchSession {
  const stamina: Record<string, number> = {};
  const playerRatings: Record<string, number> = {};

  [...homeClub.startingXIIds, ...awayClub.startingXIIds].forEach((pid) => {
    const p = players[pid];
    if (p) {
      stamina[pid] = p.condition;
      playerRatings[pid] = 6.3;
    }
  });
  [...homeClub.benchIds, ...awayClub.benchIds].forEach((pid) => {
    const p = players[pid];
    if (p) {
      stamina[pid] = p.condition;
    }
  });

  const homeFillRatio = 0.62 + (homeClub.fanSatisfaction / 100) * 0.35;
  const attendance = Math.min(
    homeClub.stadiumCapacity,
    Math.round(homeClub.stadiumCapacity * Math.min(0.99, homeFillRatio))
  );

  return {
    fixtureId: fixture.id,
    homeClubId: homeClub.id,
    awayClubId: awayClub.id,
    minute: 0,
    isFinished: false,
    isHalftimePause: false,
    homeGoals: 0,
    awayGoals: 0,
    homeLineup: [...homeClub.startingXIIds],
    awayLineup: [...awayClub.startingXIIds],
    homeBench: [...homeClub.benchIds],
    awayBench: [...awayClub.benchIds],
    homeSubsUsed: 0,
    awaySubsUsed: 0,
    homeTactics: { ...homeClub.tactics },
    awayTactics: { ...awayClub.tactics },
    stamina,
    yellowCards: {},
    redCards: new Set<string>(),
    injuredIds: new Set<string>(),
    subbedOutIds: new Set<string>(),
    pendingSubOutIds: new Set<string>(),
    userWindowBaseline: null,
    playerGoals: {},
    playerAssists: {},
    playerRatings,
    events: [
      {
        id: `ev_ko_${fixture.id}`,
        minute: 1,
        type: 'kickoff',
        text: `${homeClub.stadium} stadında hakemin ilk düdüğüyle maç başladı! (${attendance.toLocaleString('tr-TR')} seyirci)`,
      },
    ],
    stats: {
      homePossession: 50,
      awayPossession: 50,
      homeShots: 0,
      awayShots: 0,
      homeShotsOnTarget: 0,
      awayShotsOnTarget: 0,
      homeCorners: 0,
      awayCorners: 0,
      homeFouls: 0,
      awayFouls: 0,
      homeYellowCards: 0,
      awayYellowCards: 0,
      homeRedCards: 0,
      awayRedCards: 0,
      homeXG: 0,
      awayXG: 0,
    },
    homePossTicks: 1,
    awayPossTicks: 1,
    attendance,
  };
}

export function performLiveSubstitution(
  session: LiveMatchSession,
  clubId: string,
  outPlayerId: string,
  inPlayerId: string,
  players: Record<string, Player>
): LiveMatchSession {
  const isHome = clubId === session.homeClubId;
  const subsUsed = isHome ? session.homeSubsUsed : session.awaySubsUsed;
  if (subsUsed >= 5) return session;

  const lineup = isHome ? [...session.homeLineup] : [...session.awayLineup];
  const bench = isHome ? [...session.homeBench] : [...session.awayBench];

  const outIdx = lineup.indexOf(outPlayerId);
  const inIdx = bench.indexOf(inPlayerId);
  if (
    outIdx === -1 ||
    inIdx === -1 ||
    session.redCards.has(outPlayerId) ||
    session.subbedOutIds.has(inPlayerId) ||
    session.subbedOutIds.has(outPlayerId)
  ) {
    return session;
  }

  lineup[outIdx] = inPlayerId;
  bench[inIdx] = outPlayerId;

  const nextSubbedOut = new Set(session.subbedOutIds);
  nextSubbedOut.add(outPlayerId);

  const outP = players[outPlayerId];
  const inP = players[inPlayerId];

  const ev: MatchEvent = {
    id: `ev_sub_${session.minute}_${inPlayerId}`,
    minute: Math.max(1, session.minute),
    type: 'substitution',
    clubId,
    playerId: outPlayerId,
    subInPlayerId: inPlayerId,
    text: `Oyuncu değişikliği (${isHome ? 'Ev Sahibi' : 'Deplasman'}): ${outP?.name ?? 'Oyuncu'} çıktı, ${inP?.name ?? 'Oyuncu'} oyuna girdi.`,
  };

  return {
    ...session,
    homeLineup: isHome ? lineup : session.homeLineup,
    awayLineup: !isHome ? lineup : session.awayLineup,
    homeBench: isHome ? bench : session.homeBench,
    awayBench: !isHome ? bench : session.awayBench,
    homeSubsUsed: isHome ? subsUsed + 1 : session.homeSubsUsed,
    awaySubsUsed: !isHome ? subsUsed + 1 : session.awaySubsUsed,
    subbedOutIds: nextSubbedOut,
    playerRatings: {
      ...session.playerRatings,
      [inPlayerId]: session.playerRatings[inPlayerId] ?? 6.3,
    },
    events: [...session.events, ev],
  };
}

export function previewLiveUserSwap(
  session: LiveMatchSession,
  clubId: string,
  playerAId: string,
  playerBId: string
): LiveMatchSession {
  if (session.isFinished) return session;
  const isHome = clubId === session.homeClubId;
  const lineup = isHome ? [...session.homeLineup] : [...session.awayLineup];
  const bench = isHome ? [...session.homeBench] : [...session.awayBench];

  const aInXI = lineup.indexOf(playerAId);
  const bInXI = lineup.indexOf(playerBId);
  const aInBench = bench.indexOf(playerAId);
  const bInBench = bench.indexOf(playerBId);

  if (
    session.redCards.has(playerAId) ||
    session.redCards.has(playerBId) ||
    session.subbedOutIds.has(playerAId) ||
    session.subbedOutIds.has(playerBId)
  ) {
    return session;
  }

  // Both on pitch: positional swap only
  if (aInXI !== -1 && bInXI !== -1) {
    [lineup[aInXI], lineup[bInXI]] = [lineup[bInXI], lineup[aInXI]];
    return {
      ...session,
      homeLineup: isHome ? lineup : session.homeLineup,
      awayLineup: !isHome ? lineup : session.awayLineup,
    };
  }

  // One on pitch, one on bench
  let outIdx = -1;
  let inIdx = -1;
  if (aInXI !== -1 && bInBench !== -1) {
    outIdx = aInXI;
    inIdx = bInBench;
  } else if (bInXI !== -1 && aInBench !== -1) {
    outIdx = bInXI;
    inIdx = aInBench;
  } else {
    return session;
  }

  const baseline =
    session.userWindowBaseline && session.userWindowBaseline.clubId === clubId
      ? session.userWindowBaseline
      : {
          clubId,
          lineup: isHome ? [...session.homeLineup] : [...session.awayLineup],
          subsUsed: isHome ? session.homeSubsUsed : session.awaySubsUsed,
        };

  const tempId = lineup[outIdx];
  lineup[outIdx] = bench[inIdx];
  bench[inIdx] = tempId;

  const pendingOut = baseline.lineup.filter((id) => !lineup.includes(id));
  if (baseline.subsUsed + pendingOut.length > 5) {
    return session;
  }

  return {
    ...session,
    homeLineup: isHome ? lineup : session.homeLineup,
    awayLineup: !isHome ? lineup : session.awayLineup,
    homeBench: isHome ? bench : session.homeBench,
    awayBench: !isHome ? bench : session.awayBench,
    homeSubsUsed: isHome ? baseline.subsUsed + pendingOut.length : session.homeSubsUsed,
    awaySubsUsed: !isHome ? baseline.subsUsed + pendingOut.length : session.awaySubsUsed,
    pendingSubOutIds: new Set(pendingOut),
    userWindowBaseline: baseline,
  };
}

export function commitLiveUserSubstitutions(
  session: LiveMatchSession,
  players: Record<string, Player>
): LiveMatchSession {
  const baseline = session.userWindowBaseline;
  if (!baseline) return session;

  const isHome = baseline.clubId === session.homeClubId;
  const currentLineup = isHome ? session.homeLineup : session.awayLineup;
  const newlyOut = baseline.lineup.filter((id) => !currentLineup.includes(id));
  const newlyIn = currentLineup.filter((id) => !baseline.lineup.includes(id));

  if (newlyOut.length === 0) {
    return {
      ...session,
      pendingSubOutIds: new Set<string>(),
      userWindowBaseline: null,
    };
  }

  const nextSubbedOut = new Set(session.subbedOutIds);
  const nextRatings = { ...session.playerRatings };
  const newEvents: MatchEvent[] = [];

  newlyOut.forEach((outId, i) => {
    nextSubbedOut.add(outId);
    const inId = newlyIn[i];
    if (inId) {
      nextRatings[inId] = nextRatings[inId] ?? 6.3;
    }
    const outP = players[outId];
    const inP = inId ? players[inId] : undefined;
    newEvents.push({
      id: `ev_sub_${session.minute}_${outId}_${inId ?? i}`,
      minute: Math.max(1, session.minute),
      type: 'substitution',
      clubId: baseline.clubId,
      playerId: outId,
      subInPlayerId: inId,
      text: `Oyuncu değişikliği (${isHome ? 'Ev Sahibi' : 'Deplasman'}): ${outP?.name ?? 'Oyuncu'} çıktı, ${inP?.name ?? 'Oyuncu'} oyuna girdi.`,
    });
  });

  return {
    ...session,
    subbedOutIds: nextSubbedOut,
    pendingSubOutIds: new Set<string>(),
    userWindowBaseline: null,
    playerRatings: nextRatings,
    events: [...session.events, ...newEvents],
  };
}

function maybeAISubstitutionMut(
  session: LiveMatchSession,
  isHome: boolean,
  club: Club,
  players: Record<string, Player>
): void {
  const subsUsed = isHome ? session.homeSubsUsed : session.awaySubsUsed;
  if (subsUsed >= 4 || session.minute < 58) return;
  if (Math.random() > 0.12) return;

  const lineup = isHome ? session.homeLineup : session.awayLineup;
  const bench = isHome ? session.homeBench : session.awayBench;
  if (bench.length === 0) return;

  let tiredId: string | null = null;
  let lowestCond = 78;
  for (let idx = 1; idx < lineup.length; idx++) {
    const id = lineup[idx];
    if (session.redCards.has(id)) continue;
    const c = session.stamina[id] ?? 80;
    if (c < lowestCond) {
      lowestCond = c;
      tiredId = id;
    }
  }
  if (!tiredId) return;

  const outPlayer = players[tiredId];
  let bestCandidate: Player | null = null;
  let bestScore = -1;
  for (const id of bench) {
    const p = players[id];
    if (!p || p.position === 'GK' || session.subbedOutIds.has(p.id)) continue;
    const score = p.overall + (p.position === outPlayer?.position ? 8 : 0);
    if (score > bestScore) {
      bestScore = score;
      bestCandidate = p;
    }
  }
  if (!bestCandidate) return;

  const outIdx = lineup.indexOf(tiredId);
  const inIdx = bench.indexOf(bestCandidate.id);
  if (outIdx === -1 || inIdx === -1 || session.subbedOutIds.has(tiredId)) return;

  lineup[outIdx] = bestCandidate.id;
  bench[inIdx] = tiredId;
  session.subbedOutIds.add(tiredId);
  if (isHome) session.homeSubsUsed += 1;
  else session.awaySubsUsed += 1;
  session.playerRatings[bestCandidate.id] = session.playerRatings[bestCandidate.id] ?? 6.3;
  session.events.push({
    id: `ev_sub_${session.minute}_${bestCandidate.id}`,
    minute: Math.max(1, session.minute),
    type: 'substitution',
    clubId: club.id,
    playerId: tiredId,
    subInPlayerId: bestCandidate.id,
    text: `Oyuncu değişikliği (${isHome ? 'Ev Sahibi' : 'Deplasman'}): ${outPlayer?.name ?? 'Oyuncu'} çıktı, ${bestCandidate.name} oyuna girdi.`,
  });
}

function stepMatchMinuteMut(
  session: LiveMatchSession,
  homeClub: Club,
  awayClub: Club,
  players: Record<string, Player>,
  userClubId?: string,
  isHalftimeRecoverySkip = false
): void {
  if (session.isFinished) return;

  session.minute += 1;
  const m = session.minute;

  // Halftime
  if (m === 46 && !isHalftimeRecoverySkip) {
    // Minor stamina recovery at HT
    Object.keys(session.stamina).forEach((pid) => {
      session.stamina[pid] = Math.min(100, session.stamina[pid] + 4);
    });
    session.events.push({
      id: `ev_ht_${session.fixtureId}`,
      minute: 45,
      type: 'halftime',
      text: `İlk yarı sona erdi: ${homeClub.name} ${session.homeGoals} - ${session.awayGoals} ${awayClub.name}`,
    });
  }

  // Drain stamina per minute based on pressing & tempo
  const drainSide = (lineup: string[], tac: Tactics) => {
    const tacDrain = 0.28 + (tac.pressing - 1) * 0.06 + (tac.tempo - 1) * 0.04;
    lineup.forEach((pid, idx) => {
      if (session.redCards.has(pid)) return;
      const p = players[pid];
      if (!p) return;
      const stamRes = 0.72 + (100 - p.attributes.stamina) * 0.005;
      const mult = idx === 0 ? 0.22 : tacDrain * stamRes;
      session.stamina[pid] = Math.max(22, (session.stamina[pid] ?? 90) - mult);
    });
  };
  drainSide(session.homeLineup, session.homeTactics);
  drainSide(session.awayLineup, session.awayTactics);

  // Compute live strengths
  const homeVirtClub: Club = { ...homeClub, tactics: session.homeTactics };
  const awayVirtClub: Club = { ...awayClub, tactics: session.awayTactics };

  const hStr = calculateTeamStrength(homeVirtClub, players, session.homeLineup, session.stamina, session.redCards);
  const aStr = calculateTeamStrength(awayVirtClub, players, session.awayLineup, session.stamina, session.redCards);

  // Home advantage (+3.5 effective points)
  const homeMidEff = hStr.midfield + 3 + (session.homeTactics.passingStyle - 3) * 1.4;
  const awayMidEff = aStr.midfield + (session.awayTactics.passingStyle - 3) * 1.4;
  const homePossShare = Math.max(0.28, Math.min(0.72, 0.5 + (homeMidEff - awayMidEff) * 0.015));

  if (Math.random() < homePossShare) {
    session.homePossTicks += 1;
  } else {
    session.awayPossTicks += 1;
  }
  const totalTicks = session.homePossTicks + session.awayPossTicks;
  session.stats.homePossession = Math.round((session.homePossTicks / totalTicks) * 100);
  session.stats.awayPossession = 100 - session.stats.homePossession;

  // Fouls & Cards check (~13% chance per minute for a foul)
  if (Math.random() < 0.13) {
    const homeAgg = 0.45 + (session.homeTactics.defensiveApproach + session.homeTactics.pressing) * 0.06;
    const awayAgg = 0.45 + (session.awayTactics.defensiveApproach + session.awayTactics.pressing) * 0.06;
    const foulByHome = Math.random() < homeAgg / (homeAgg + awayAgg);
    const foulClub = foulByHome ? homeClub : awayClub;
    const foulLineup = foulByHome ? session.homeLineup : session.awayLineup;
    const foulTac = foulByHome ? session.homeTactics : session.awayTactics;

    if (foulByHome) session.stats.homeFouls += 1;
    else session.stats.awayFouls += 1;

    const cardProb = 0.12 + (foulTac.defensiveApproach - 3) * 0.035;
    if (Math.random() < cardProb) {
      const offender = pickWeightedPlayer(foulLineup, players, session.redCards, (p, idx) =>
        idx === 0 ? 0.1 : p.position === 'DEF' ? 3 : p.position === 'MID' ? 2.2 : 1
      );
      if (offender) {
        const prevY = session.yellowCards[offender.id] ?? 0;
        if (prevY >= 1 || Math.random() < 0.04) {
          session.redCards.add(offender.id);
          if (foulByHome) session.stats.homeRedCards += 1;
          else session.stats.awayRedCards += 1;
          session.playerRatings[offender.id] = Math.max(4.0, (session.playerRatings[offender.id] ?? 6.3) - 1.4);
          session.events.push({
            id: `ev_rc_${m}_${offender.id}`,
            minute: m,
            type: 'red_card',
            clubId: foulClub.id,
            playerId: offender.id,
            text: `KIRMIZI KART! ${foulClub.shortName} oyuncusu ${offender.name} oyun dışı kaldı!`,
          });
        } else {
          session.yellowCards[offender.id] = 1;
          if (foulByHome) session.stats.homeYellowCards += 1;
          else session.stats.awayYellowCards += 1;
          session.playerRatings[offender.id] = Math.max(4.5, (session.playerRatings[offender.id] ?? 6.3) - 0.35);
          session.events.push({
            id: `ev_yc_${m}_${offender.id}`,
            minute: m,
            type: 'yellow_card',
            clubId: foulClub.id,
            playerId: offender.id,
            text: `Sarı kart: ${offender.name} (${foulClub.shortName})`,
          });
        }
      }
    }
  }

  // Attacking chance generation (~23% base + tempo effect)
  const avgTempo = (session.homeTactics.tempo + session.awayTactics.tempo) / 2;
  const chanceRate = 0.21 + (avgTempo - 3) * 0.025;

  if (Math.random() < chanceRate) {
    const homeAttWeight =
      Math.max(10, hStr.attack + 4 - aStr.defense * 0.45) * (0.85 + session.homeTactics.attackingMentality * 0.08);
    const awayAttWeight =
      Math.max(10, aStr.attack - hStr.defense * 0.45) * (0.85 + session.awayTactics.attackingMentality * 0.08);

    const isHomeAttack = Math.random() < homeAttWeight / (homeAttWeight + awayAttWeight);
    const attClub = isHomeAttack ? homeClub : awayClub;
    const defClub = isHomeAttack ? awayClub : homeClub;
    const attLineup = isHomeAttack ? session.homeLineup : session.awayLineup;
    const defLineup = isHomeAttack ? session.awayLineup : session.homeLineup;
    const attStrength = isHomeAttack ? hStr : aStr;
    const defStrength = isHomeAttack ? aStr : hStr;

    const shooter = pickWeightedPlayer(attLineup, players, session.redCards, (p, idx) => {
      if (idx === 0) return 0;
      const posMult = p.position === 'FWD' ? 4.5 : p.position === 'MID' ? 2.1 : 0.4;
      return posMult * (p.attributes.shooting / 65);
    });

    const assister = pickWeightedPlayer(attLineup, players, session.redCards, (p, idx) => {
      if (idx === 0 || (shooter && p.id === shooter.id)) return 0;
      const posMult = p.position === 'MID' ? 3.5 : p.position === 'FWD' ? 2.2 : 1.0;
      return posMult * (p.attributes.passing / 65);
    });

    const gkId = defLineup[0];
    const gk = gkId ? players[gkId] : undefined;

    if (shooter) {
      // Corner possibility before or from shot
      if (Math.random() < 0.28) {
        if (isHomeAttack) session.stats.homeCorners += 1;
        else session.stats.awayCorners += 1;
      }

      const shotQuality =
        0.13 +
        (attStrength.attack + (isHomeAttack ? 3 : 0) - defStrength.defense) * 0.0045 +
        (shooter.attributes.shooting - 70) * 0.003 -
        (defStrength.goalkeeping - 72) * 0.003;

      const xGVal = Math.max(0.04, Math.min(0.45, shotQuality * 1.15));
      if (isHomeAttack) {
        session.stats.homeShots += 1;
        session.stats.homeXG = Number((session.stats.homeXG + xGVal).toFixed(2));
      } else {
        session.stats.awayShots += 1;
        session.stats.awayXG = Number((session.stats.awayXG + xGVal).toFixed(2));
      }

      const onTargetProb = Math.max(0.28, Math.min(0.72, 0.42 + (shooter.attributes.shooting - 70) * 0.008));
      if (Math.random() < onTargetProb) {
        if (isHomeAttack) session.stats.homeShotsOnTarget += 1;
        else session.stats.awayShotsOnTarget += 1;

        const goalProb = Math.max(0.14, Math.min(0.52, shotQuality * 1.95));
        if (Math.random() < goalProb) {
          // GOAL!
          if (isHomeAttack) session.homeGoals += 1;
          else session.awayGoals += 1;

          session.playerGoals[shooter.id] = (session.playerGoals[shooter.id] ?? 0) + 1;
          session.playerRatings[shooter.id] = Math.min(10, (session.playerRatings[shooter.id] ?? 6.4) + 1.1);

          if (assister) {
            session.playerAssists[assister.id] = (session.playerAssists[assister.id] ?? 0) + 1;
            session.playerRatings[assister.id] = Math.min(10, (session.playerRatings[assister.id] ?? 6.4) + 0.65);
          }

          if (gk) {
            session.playerRatings[gk.id] = Math.max(4.8, (session.playerRatings[gk.id] ?? 6.3) - 0.25);
          }

          const scoreStr = `${homeClub.shortName} ${session.homeGoals}-${session.awayGoals} ${awayClub.shortName}`;
          const assistTxt = assister ? ` (Asist: ${assister.name})` : '';
          session.events.push({
            id: `ev_goal_${m}_${shooter.id}`,
            minute: m,
            type: 'goal',
            clubId: attClub.id,
            playerId: shooter.id,
            assistPlayerId: assister?.id,
            text: `GOL! ${attClub.name} adına ${shooter.name} ağları sarstı!${assistTxt} [${scoreStr}]`,
          });
        } else {
          // Great save!
          if (gk) {
            session.playerRatings[gk.id] = Math.min(9.8, (session.playerRatings[gk.id] ?? 6.3) + 0.35);
          }
          if (Math.random() < 0.55) {
            session.events.push({
              id: `ev_save_${m}_${shooter.id}`,
              minute: m,
              type: 'shot_saved',
              clubId: defClub.id,
              playerId: gk?.id,
              text: `${gk ? gk.name : 'Kaleci'} kritik bir kurtarışla ${shooter.name}'in şutunu çıkardı!`,
            });
          }
        }
      } else if (Math.random() < 0.38) {
        session.events.push({
          id: `ev_miss_${m}_${shooter.id}`,
          minute: m,
          type: 'attack',
          clubId: attClub.id,
          playerId: shooter.id,
          text: `Tehlikeli atak! ${attClub.shortName} oyuncusu ${shooter.name}'in vuruşu az farkla auta çıktı.`,
        });
      }
    }
  }

  // Minor injury check (~0.5% per minute)
  if (Math.random() < 0.0045) {
    const hurt = pickWeightedPlayer(
      Math.random() < 0.5 ? session.homeLineup : session.awayLineup,
      players,
      session.redCards,
      (p, idx) => (idx === 0 ? 0.1 : 120 - (session.stamina[p.id] ?? 90))
    );
    if (hurt && !session.injuredIds.has(hurt.id)) {
      session.injuredIds.add(hurt.id);
      session.events.push({
        id: `ev_inj_${m}_${hurt.id}`,
        minute: m,
        type: 'injury',
        clubId: hurt.clubId ?? undefined,
        playerId: hurt.id,
        text: `Sakatlık uyarısı: ${hurt.name} aldığı darbe sonrası sekerek oyuna devam ediyor.`,
      });
    }
  }

  // AI substitutions for AI-controlled sides
  if (homeClub.id !== userClubId) {
    maybeAISubstitutionMut(session, true, homeClub, players);
  }
  if (awayClub.id !== userClubId) {
    maybeAISubstitutionMut(session, false, awayClub, players);
  }

  // Fulltime at minute 90
  if (m >= 90) {
    session.isFinished = true;
    // Winning/clean sheet rating bonus
    const homeWon = session.homeGoals > session.awayGoals;
    const awayWon = session.awayGoals > session.homeGoals;
    session.homeLineup.forEach((pid, idx) => {
      let bonus = homeWon ? 0.45 : awayWon ? -0.25 : 0.1;
      if (idx <= 4 && session.awayGoals === 0) bonus += 0.35;
      session.playerRatings[pid] = Number(
        Math.max(4.5, Math.min(9.9, (session.playerRatings[pid] ?? 6.3) + bonus)).toFixed(1)
      );
    });
    session.awayLineup.forEach((pid, idx) => {
      let bonus = awayWon ? 0.45 : homeWon ? -0.25 : 0.1;
      if (idx <= 4 && session.homeGoals === 0) bonus += 0.35;
      session.playerRatings[pid] = Number(
        Math.max(4.5, Math.min(9.9, (session.playerRatings[pid] ?? 6.3) + bonus)).toFixed(1)
      );
    });

    session.events.push({
      id: `ev_ft_${session.fixtureId}`,
      minute: 90,
      type: 'fulltime',
      text: `Maç sona erdi! ${homeClub.name} ${session.homeGoals} - ${session.awayGoals} ${awayClub.name}`,
    });
  }
}

export function stepMatchMinute(
  rawPrev: LiveMatchSession,
  homeClub: Club,
  awayClub: Club,
  players: Record<string, Player>,
  userClubId?: string
): LiveMatchSession {
  if (rawPrev.isFinished) return rawPrev;
  const prev = rawPrev.userWindowBaseline ? commitLiveUserSubstitutions(rawPrev, players) : rawPrev;

  const session: LiveMatchSession = {
    ...prev,
    homeLineup: [...prev.homeLineup],
    awayLineup: [...prev.awayLineup],
    homeBench: [...prev.homeBench],
    awayBench: [...prev.awayBench],
    redCards: new Set(prev.redCards),
    injuredIds: new Set(prev.injuredIds),
    subbedOutIds: new Set(prev.subbedOutIds),
    pendingSubOutIds: new Set(prev.pendingSubOutIds),
    stamina: { ...prev.stamina },
    yellowCards: { ...prev.yellowCards },
    playerGoals: { ...prev.playerGoals },
    playerAssists: { ...prev.playerAssists },
    playerRatings: { ...prev.playerRatings },
    events: [...prev.events],
    stats: { ...prev.stats },
  };

  stepMatchMinuteMut(session, homeClub, awayClub, players, userClubId, prev.isHalftimePause);
  return session;
}

export function finalizeMatchSession(
  session: LiveMatchSession,
  fixture: Fixture,
  players: Record<string, Player>
): Fixture {
  const allPlayed = new Set<string>([
    ...session.homeLineup,
    ...session.awayLineup,
    ...Object.keys(session.playerRatings),
  ]);

  const ratings: MatchPlayerRating[] = [];
  allPlayed.forEach((pid) => {
    const p = players[pid];
    if (!p) return;
    const rawR = session.playerRatings[pid] ?? 6.3;
    const rating = Number(Math.max(4.5, Math.min(9.9, rawR)).toFixed(1));
    ratings.push({
      playerId: pid,
      clubId: p.clubId ?? '',
      name: p.name,
      position: p.position,
      rating,
      goals: session.playerGoals[pid] ?? 0,
      assists: session.playerAssists[pid] ?? 0,
      yellowCard: (session.yellowCards[pid] ?? 0) > 0,
      redCard: session.redCards.has(pid),
    });
  });

  ratings.sort((a, b) => b.rating - a.rating);
  const motm = ratings[0]?.playerId;

  return {
    ...fixture,
    played: true,
    homeGoals: session.homeGoals,
    awayGoals: session.awayGoals,
    events: session.events,
    stats: session.stats,
    playerRatings: ratings,
    manOfTheMatchId: motm,
    attendance: session.attendance,
  };
}

export function simulateFullMatch(
  fixture: Fixture,
  homeClub: Club,
  awayClub: Club,
  players: Record<string, Player>,
  compactAiEvents = false
): Fixture {
  const session = createLiveMatchSession(fixture, homeClub, awayClub, players);
  while (!session.isFinished) {
    stepMatchMinuteMut(session, homeClub, awayClub, players, undefined, session.isHalftimePause);
  }
  const finalized = finalizeMatchSession(session, fixture, players);
  if (compactAiEvents) {
    return {
      ...finalized,
      events: finalized.events.filter(
        (e) => e.type === 'goal' || e.type === 'red_card' || e.type === 'fulltime'
      ),
    };
  }
  return finalized;
}
