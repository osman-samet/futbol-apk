import { autoSelectLineup, buildInitialSuperLigData } from '../data/superLig2025_26';
import {
  CareerState,
  Club,
  FinanceRecord,
  Fixture,
  IncomingTransferOffer,
  LeagueStandingRow,
  NewsItem,
  Player,
  SeasonHistoryEntry,
} from '../types/game';
import { simulateFullMatch } from './matchEngine';

export function generateDoubleRoundRobinFixtures(
  clubIds: string[],
  leagueId: string
): Fixture[] {
  const teams = [...clubIds];
  // Shuffle deterministically-ish for variety per new career
  for (let i = teams.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [teams[i], teams[j]] = [teams[j], teams[i]];
  }

  const n = teams.length; // 18
  const half = n / 2; // 9
  const firstHalf: Fixture[] = [];

  const rotation = teams.slice(1);
  const fixed = teams[0];

  for (let round = 0; round < n - 1; round++) {
    const week = round + 1;
    const roundTeams = [fixed, ...rotation];

    for (let i = 0; i < half; i++) {
      const t1 = roundTeams[i];
      const t2 = roundTeams[n - 1 - i];
      const swap = (round + i) % 2 === 1;
      const home = swap ? t2 : t1;
      const away = swap ? t1 : t2;

      firstHalf.push({
        id: `fix_${leagueId}_w${week}_${i}`,
        leagueId,
        week,
        homeClubId: home,
        awayClubId: away,
        played: false,
        homeGoals: null,
        awayGoals: null,
        events: [],
      });
    }

    // Rotate clockwise
    const last = rotation.pop()!;
    rotation.unshift(last);
  }

  const secondHalf: Fixture[] = firstHalf.map((f, idx) => ({
    id: `fix_${leagueId}_w${f.week + (n - 1)}_${idx % half}`,
    leagueId,
    week: f.week + (n - 1),
    homeClubId: f.awayClubId,
    awayClubId: f.homeClubId,
    played: false,
    homeGoals: null,
    awayGoals: null,
    events: [],
  }));

  return [...firstHalf, ...secondHalf];
}

export function createNewCareer(userClubId: string, managerName: string): CareerState {
  const { clubs, players } = buildInitialSuperLigData();
  const cleanManager = managerName.trim() || 'Teknik Direktör';

  if (clubs[userClubId]) {
    clubs[userClubId] = {
      ...clubs[userClubId],
      managerName: cleanManager,
    };
  }

  const clubIds = Object.keys(clubs);
  const fixtures = generateDoubleRoundRobinFixtures(clubIds, 'tr-super-lig');
  const chosen = clubs[userClubId];

  const news: NewsItem[] = [
    {
      id: 'news_welcome_1',
      week: 1,
      season: '2026-27',
      category: 'Yönetim',
      title: `${chosen.name}, yeni teknik direktörü ${cleanManager} ile sözleşme imzaladı`,
      summary: `Yönetim kurulu sezon hedefini "${chosen.seasonObjective}" olarak açıkladı. Taraftarlar ilk hafta maçını sabırsızlıkla bekliyor.`,
      clubId: userClubId,
      read: false,
    },
    {
      id: 'news_league_start',
      week: 1,
      season: '2026-27',
      category: 'Lig',
      title: '2026-27 Türkiye Süper Lig sezonu başlıyor',
      summary: '18 kulübün 34 hafta boyunca mücadele edeceği yeni sezonda transfer penceresi açık.',
      read: false,
    },
  ];

  const initialOffersResult = generateWeeklyIncomingOffers(
    clubs,
    players,
    userClubId,
    1,
    '2026-27',
    [],
    true
  );

  return {
    saveId: `save_${Date.now()}`,
    managerName: cleanManager,
    userClubId,
    leagueId: 'tr-super-lig',
    seasonLabel: '2026-27',
    seasonNumber: 1,
    currentWeek: 1,
    totalWeeks: 34,
    clubs,
    players,
    fixtures,
    news: [...initialOffersResult.offerNews, ...news],
    finances: [
      {
        id: 'fin_init_sponsor',
        week: 1,
        season: '2026-27',
        label: `Sezon Açılış Sponsorluk Avansı (${chosen.sponsorName})`,
        amount: chosen.weeklySponsorIncome * 4,
        category: 'Sponsorluk',
      },
    ],
    history: [],
    incomingOffers: initialOffersResult.newOffers,
    isSacked: false,
    lastSavedAt: new Date().toISOString(),
  };
}

export function computeStandings(
  clubs: Record<string, Club>,
  fixtures: Fixture[]
): LeagueStandingRow[] {
  const rows: Record<string, LeagueStandingRow> = {};

  Object.values(clubs).forEach((c) => {
    rows[c.id] = {
      clubId: c.id,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDifference: 0,
      points: 0,
      form: [],
    };
  });

  const playedFixtures = fixtures
    .filter((f) => f.played && f.homeGoals !== null && f.awayGoals !== null)
    .sort((a, b) => a.week - b.week);

  for (const f of playedFixtures) {
    const h = rows[f.homeClubId];
    const a = rows[f.awayClubId];
    if (!h || !a) continue;

    const hg = f.homeGoals!;
    const ag = f.awayGoals!;

    h.played += 1;
    a.played += 1;
    h.goalsFor += hg;
    h.goalsAgainst += ag;
    a.goalsFor += ag;
    a.goalsAgainst += hg;

    if (hg > ag) {
      h.won += 1;
      h.points += 3;
      h.form.push('G');
      a.lost += 1;
      a.form.push('M');
    } else if (ag > hg) {
      a.won += 1;
      a.points += 3;
      a.form.push('G');
      h.lost += 1;
      h.form.push('M');
    } else {
      h.drawn += 1;
      a.drawn += 1;
      h.points += 1;
      a.points += 1;
      h.form.push('B');
      a.form.push('B');
    }

    h.goalDifference = h.goalsFor - h.goalsAgainst;
    a.goalDifference = a.goalsFor - a.goalsAgainst;
  }

  return Object.values(rows)
    .map((r) => ({ ...r, form: r.form.slice(-5) }))
    .sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.goalDifference !== a.goalDifference) return b.goalDifference - a.goalDifference;
      if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
      return clubs[a.clubId].name.localeCompare(clubs[b.clubId].name, 'tr');
    });
}

function applyMatchResultsToPlayersAndClubs(
  playedFixtures: Fixture[],
  clubs: Record<string, Club>,
  players: Record<string, Player>,
  userClubId: string,
  week: number,
  seasonLabel: string
): {
  clubs: Record<string, Club>;
  players: Record<string, Player>;
  finances: FinanceRecord[];
  news: NewsItem[];
} {
  const nextClubs = { ...clubs };
  const nextPlayers = { ...players };
  const finances: FinanceRecord[] = [];
  const news: NewsItem[] = [];

  for (const fix of playedFixtures) {
    if (!fix.played || fix.homeGoals === null || fix.awayGoals === null) continue;
    const hg = fix.homeGoals;
    const ag = fix.awayGoals;

    // Update player stats
    fix.playerRatings?.forEach((pr) => {
      const p = nextPlayers[pr.playerId];
      if (!p) return;
      const isHome = p.clubId === fix.homeClubId;
      const conceded = isHome ? ag : hg;
      const nextYellow = p.yellowCards + (pr.yellowCard ? 1 : 0);
      const yellowBan = pr.yellowCard && nextYellow % 4 === 0 ? 1 : 0;
      const redBan = pr.redCard ? 1 : 0;

      nextPlayers[pr.playerId] = {
        ...p,
        goals: p.goals + pr.goals,
        assists: p.assists + pr.assists,
        appearances: p.appearances + 1,
        cleanSheets: p.cleanSheets + (p.position === 'GK' && conceded === 0 ? 1 : 0),
        yellowCards: nextYellow,
        redCards: p.redCards + (pr.redCard ? 1 : 0),
        suspendedMatches: Math.max(p.suspendedMatches, yellowBan + redBan),
        ratingSum: Number((p.ratingSum + pr.rating).toFixed(2)),
        ratingCount: p.ratingCount + 1,
        condition: Math.max(48, p.condition - 14),
        morale: Math.max(
          25,
          Math.min(
            99,
            p.morale +
              ((isHome && hg > ag) || (!isHome && ag > hg) ? 4 : hg === ag ? 1 : -3) +
              pr.goals * 3
          )
        ),
      };
    });

    // Random post-match minor injury chance (2% per played match)
    if (Math.random() < 0.08 && fix.playerRatings && fix.playerRatings.length > 0) {
      const idx = Math.floor(Math.random() * fix.playerRatings.length);
      const victimId = fix.playerRatings[idx].playerId;
      const v = nextPlayers[victimId];
      if (v && v.injuryWeeks === 0) {
        const injLen = 1 + Math.floor(Math.random() * 3);
        nextPlayers[victimId] = { ...v, injuryWeeks: injLen };
        if (v.clubId === userClubId) {
          news.push({
            id: `news_inj_w${week}_${v.id}`,
            week,
            season: seasonLabel,
            category: 'Sağlık',
            title: `${v.name} sakatlandı (${injLen} hafta)`,
            summary: `Sağlık ekibimiz ${v.name}'in kas zorlanması nedeniyle yaklaşık ${injLen} hafta sahalardan uzak kalacağını bildirdi.`,
            clubId: userClubId,
            read: false,
          });
        }
      }
    }

    // Update user club matchday finances, board confidence & fan satisfaction
    if (fix.homeClubId === userClubId || fix.awayClubId === userClubId) {
      const isHome = fix.homeClubId === userClubId;
      const myClub = nextClubs[userClubId];
      const oppClub = nextClubs[isHome ? fix.awayClubId : fix.homeClubId];
      const myGoals = isHome ? hg : ag;
      const oppGoals = isHome ? ag : hg;

      const ticketIncome = isHome ? (fix.attendance ?? 20000) * 28 : 0;
      const winBonus = myGoals > oppGoals ? 220_000 : myGoals === oppGoals ? 75_000 : 0;

      if (ticketIncome > 0) {
        finances.push({
          id: `fin_tkt_w${week}`,
          week,
          season: seasonLabel,
          label: `Maç Günü Bilet Geliri (${oppClub.name} maçı)`,
          amount: ticketIncome,
          category: 'Bilet',
        });
      }
      if (winBonus > 0) {
        finances.push({
          id: `fin_pts_w${week}`,
          week,
          season: seasonLabel,
          label: `TFF Yayın & Puan Primi (${week}. Hafta)`,
          amount: winBonus,
          category: 'Ödül',
        });
      }

      const confDelta = myGoals > oppGoals ? 4 : myGoals === oppGoals ? 0 : -5;
      const fanDelta =
        myGoals > oppGoals
          ? 5 + (myGoals - oppGoals >= 2 ? 2 : 0)
          : myGoals === oppGoals
          ? 0
          : -5;

      nextClubs[userClubId] = {
        ...myClub,
        balance: myClub.balance + ticketIncome + winBonus,
        transferBudget: myClub.transferBudget + Math.round((ticketIncome + winBonus) * 0.25),
        boardConfidence: Math.max(5, Math.min(100, myClub.boardConfidence + confDelta)),
        fanSatisfaction: Math.max(5, Math.min(100, myClub.fanSatisfaction + fanDelta)),
      };

      const resLabel = myGoals > oppGoals ? 'Galibiyet' : myGoals === oppGoals ? 'Beraberlik' : 'Mağlubiyet';
      news.push({
        id: `news_match_w${week}`,
        week,
        season: seasonLabel,
        category: 'Maç',
        title: `${week}. Hafta ${resLabel}: ${nextClubs[fix.homeClubId].name} ${hg}-${ag} ${nextClubs[fix.awayClubId].name}`,
        summary:
          myGoals > oppGoals
            ? `${myClub.name}, ${oppClub.name} karşısında kritik 3 puanı hanesine yazdırdı.`
            : myGoals === oppGoals
            ? `Mücadelede taraflar sahadan 1'er puanla ayrıldı.`
            : `${myClub.name}, ${oppClub.name} karşısında sahadan puansız ayrıldı.`,
        clubId: userClubId,
        read: false,
      });
    }
  }

  return { clubs: nextClubs, players: nextPlayers, finances, news };
}

export function advanceMatchweek(
  state: CareerState,
  userPlayedFixture?: Fixture
): CareerState {
  const week = state.currentWeek;
  let nextClubs = { ...state.clubs };
  let nextPlayers = { ...state.players };

  // Decrement existing suspensions & injuries before next week
  Object.values(nextPlayers).forEach((p) => {
    const newInj = Math.max(0, p.injuryWeeks - 1);
    const newSusp = Math.max(0, p.suspendedMatches - 1);
    const condRec = p.injuryWeeks > 0 ? 75 : Math.min(100, p.condition + 16);

    // Subtle organic young player development every 4 weeks
    let newOvr = p.overall;
    if (week % 4 === 0 && p.age <= 23 && p.overall < p.potential && p.appearances > 0) {
      if (Math.random() < 0.45) newOvr = Math.min(p.potential, p.overall + 1);
    }

    nextPlayers[p.id] = {
      ...p,
      injuryWeeks: newInj,
      suspendedMatches: newSusp,
      condition: condRec,
      overall: newOvr,
    };
  });

  // Ensure AI clubs pick valid lineups for the week
  Object.values(nextClubs).forEach((c) => {
    if (c.id !== state.userClubId) {
      const clubPs = Object.values(nextPlayers).filter((p) => p.clubId === c.id);
      const { startingXIIds, benchIds } = autoSelectLineup(clubPs, c.tactics.formation);
      nextClubs[c.id] = { ...c, startingXIIds, benchIds };
    }
  });

  // Simulate all unplayed fixtures of currentWeek
  const simulatedWeekFixtures: Fixture[] = [];
  const nextFixtures = state.fixtures.map((f) => {
    if (f.week !== week) return f;
    if (userPlayedFixture && f.id === userPlayedFixture.id) {
      simulatedWeekFixtures.push(userPlayedFixture);
      return userPlayedFixture;
    }
    if (f.played) {
      simulatedWeekFixtures.push(f);
      return f;
    }
    const sim = simulateFullMatch(f, nextClubs[f.homeClubId], nextClubs[f.awayClubId], nextPlayers);
    simulatedWeekFixtures.push(sim);
    return sim;
  });

  const postMatch = applyMatchResultsToPlayersAndClubs(
    simulatedWeekFixtures,
    nextClubs,
    nextPlayers,
    state.userClubId,
    week,
    state.seasonLabel
  );
  nextClubs = postMatch.clubs;
  nextPlayers = postMatch.players;

  // Weekly wages & sponsor income for user club
  const userClub = nextClubs[state.userClubId];
  const userWageTotal = Object.values(nextPlayers)
    .filter((p) => p.clubId === state.userClubId)
    .reduce((acc, p) => acc + p.wage, 0);

  const weeklyNet = userClub.weeklySponsorIncome - userWageTotal;
  const newFinances: FinanceRecord[] = [
    ...postMatch.finances,
    {
      id: `fin_sp_w${week}`,
      week,
      season: state.seasonLabel,
      label: `Haftalık Sponsorluk Geliri (${userClub.sponsorName})`,
      amount: userClub.weeklySponsorIncome,
      category: 'Sponsorluk',
    },
    {
      id: `fin_wg_w${week}`,
      week,
      season: state.seasonLabel,
      label: `Kadro Haftalık Maaş Gideri`,
      amount: -userWageTotal,
      category: 'Maaş',
    },
  ];

  // Check board confidence relative to league target after week 8
  const standings = computeStandings(nextClubs, nextFixtures);
  const myPos = standings.findIndex((r) => r.clubId === state.userClubId) + 1;
  let extraConf = 0;
  const extraNews: NewsItem[] = [...postMatch.news];

  if (week >= 8 && myPos > userClub.targetMinPosition + 4) {
    extraConf = -4;
    if (week % 4 === 0) {
      extraNews.push({
        id: `news_board_warn_w${week}`,
        week,
        season: state.seasonLabel,
        category: 'Yönetim',
        title: 'Yönetim Kurulu sonuçlardan endişeli',
        summary: `${userClub.name} şu an ${myPos}. sırada. Hedeflenen ilk ${userClub.targetMinPosition} potasına dönülmezse teknik kadro değişebilir.`,
        clubId: state.userClubId,
        read: false,
      });
    }
  } else if (week >= 8 && myPos <= userClub.targetMinPosition) {
    extraConf = 2;
  }

  const finalConfidence = Math.max(0, Math.min(100, userClub.boardConfidence + extraConf));
  const isSacked = week >= 10 && finalConfidence <= 16;

  if (isSacked) {
    extraNews.push({
      id: `news_sacked_w${week}`,
      week,
      season: state.seasonLabel,
      category: 'Yönetim',
      title: `${userClub.name} yönetimi ${state.managerName} ile yollarını ayırdı`,
      summary: 'Üst üste gelen puan kayıpları ve hedefin gerisinde kalınması nedeniyle yönetim kurulu görevden alma kararı aldı.',
      clubId: state.userClubId,
      read: false,
    });
  }

  nextClubs[state.userClubId] = {
    ...userClub,
    balance: userClub.balance + weeklyNet,
    boardConfidence: finalConfidence,
  };

  // Validate user club lineup for next week (remove injured/suspended if any)
  const myRoster = Object.values(nextPlayers).filter((p) => p.clubId === state.userClubId);
  const cleanXI = nextClubs[state.userClubId].startingXIIds.filter((id) => {
    const p = nextPlayers[id];
    return p && p.clubId === state.userClubId && p.injuryWeeks === 0 && p.suspendedMatches === 0;
  });
  if (cleanXI.length < 11) {
    const auto = autoSelectLineup(myRoster, nextClubs[state.userClubId].tactics.formation);
    nextClubs[state.userClubId] = {
      ...nextClubs[state.userClubId],
      startingXIIds: auto.startingXIIds,
      benchIds: auto.benchIds,
    };
  }

  // Simulate AI-to-AI transfers between other clubs
  const aiTransfers = simulateAiClubTransfers(
    nextClubs,
    nextPlayers,
    state.userClubId,
    week + 1,
    state.seasonLabel
  );
  nextClubs = aiTransfers.clubs;
  nextPlayers = aiTransfers.players;

  // Generate or refresh realistic incoming AI club transfer offers for user's players
  const activeExistingOffers = (state.incomingOffers ?? []).filter((o) => {
    const pl = nextPlayers[o.playerId];
    return pl && pl.clubId === state.userClubId && week + 1 - o.week <= 2;
  });

  const { newOffers, offerNews } = generateWeeklyIncomingOffers(
    nextClubs,
    nextPlayers,
    state.userClubId,
    week + 1,
    state.seasonLabel,
    activeExistingOffers
  );

  return {
    ...state,
    currentWeek: week + 1,
    clubs: nextClubs,
    players: nextPlayers,
    fixtures: nextFixtures,
    incomingOffers: [...newOffers, ...activeExistingOffers].slice(0, 8),
    news: [...offerNews, ...aiTransfers.transferNews, ...extraNews, ...state.news].slice(0, 60),
    finances: [...newFinances, ...state.finances].slice(0, 100),
    isSacked,
    lastSavedAt: new Date().toISOString(),
  };
}

export function startNextSeason(state: CareerState): CareerState {
  const standings = computeStandings(state.clubs, state.fixtures);
  const championRow = standings[0];
  const championClub = state.clubs[championRow.clubId];
  const myPos = standings.findIndex((r) => r.clubId === state.userClubId) + 1;
  const myRow = standings[myPos - 1];
  const myClub = state.clubs[state.userClubId];

  const topScorer = Object.values(state.players).sort((a, b) => b.goals - a.goals)[0];
  const prizeMoney = Math.max(2_000_000, Math.round((19 - myPos) * 1_250_000));

  let outcome: SeasonHistoryEntry['outcome'] = 'Orta Sıra';
  if (myPos === 1) outcome = 'Şampiyon';
  else if (myPos <= 4) outcome = 'Avrupa Kupası';
  else if (myPos <= myClub.targetMinPosition) outcome = 'Hedef Tamamlandı';
  else if (myPos >= 16) outcome = 'Küme Düştü';

  const historyEntry: SeasonHistoryEntry = {
    seasonLabel: state.seasonLabel,
    clubId: myClub.id,
    clubName: myClub.name,
    finalPosition: myPos,
    points: myRow.points,
    championClubName: championClub.name,
    topScorerName: topScorer?.name ?? '-',
    topScorerGoals: topScorer?.goals ?? 0,
    prizeMoney,
    outcome,
  };

  // Age players by 1 year, reset season stats, apply growth/decline
  const nextPlayers: Record<string, Player> = {};
  Object.values(state.players).forEach((p) => {
    let nextOvr = p.overall;
    if (p.age <= 23 && p.overall < p.potential) {
      nextOvr = Math.min(p.potential, p.overall + 2);
    } else if (p.age >= 32) {
      nextOvr = Math.max(58, p.overall - 1);
    }

    // Return expired loans
    let nextClubId = p.clubId;
    if (p.onLoanFromClubId !== undefined && p.onLoanFromClubId !== null) {
      nextClubId = p.onLoanFromClubId;
    }

    nextPlayers[p.id] = {
      ...p,
      age: p.age + 1,
      overall: nextOvr,
      clubId: nextClubId,
      onLoanFromClubId: null,
      loanWeeksRemaining: 0,
      contractYears: Math.max(1, p.contractYears - 1),
      goals: 0,
      assists: 0,
      appearances: 0,
      cleanSheets: 0,
      yellowCards: 0,
      redCards: 0,
      ratingSum: 0,
      ratingCount: 0,
      injuryWeeks: 0,
      suspendedMatches: 0,
      condition: 98,
    };
  });

  const nextClubs: Record<string, Club> = {};
  Object.values(state.clubs).forEach((c) => {
    const isMe = c.id === state.userClubId;
    const bonus = isMe ? prizeMoney : Math.round(3_500_000 + c.reputation * 60_000);
    const clubPs = Object.values(nextPlayers).filter((p) => p.clubId === c.id);
    const { startingXIIds, benchIds } = autoSelectLineup(clubPs, c.tactics.formation);
    nextClubs[c.id] = {
      ...c,
      balance: c.balance + bonus,
      transferBudget: Math.max(c.transferBudget, Math.round(bonus * 0.75 + c.reputation * 90_000)),
      boardConfidence: isMe ? 76 : c.boardConfidence,
      fanSatisfaction: isMe ? (myPos <= c.targetMinPosition ? 84 : 70) : c.fanSatisfaction,
      startingXIIds,
      benchIds,
    };
  });

  const nextStartYear = 2026 + state.seasonNumber;
  const nextSeasonLabel = `${nextStartYear}-${String((nextStartYear + 1) % 100).padStart(2, '0')}`;
  const nextFixtures = generateDoubleRoundRobinFixtures(Object.keys(nextClubs), state.leagueId);

  return {
    ...state,
    seasonLabel: nextSeasonLabel,
    seasonNumber: state.seasonNumber + 1,
    currentWeek: 1,
    clubs: nextClubs,
    players: nextPlayers,
    fixtures: nextFixtures,
    news: [
      {
        id: `news_newseason_${state.seasonNumber + 1}`,
        week: 1,
        season: nextSeasonLabel,
        category: 'Lig' as const,
        title: `${nextSeasonLabel} Süper Lig Sezonu Başladı!`,
        summary: `Geçen sezonun şampiyonu ${championClub.name} oldu. ${myClub.name} ${prizeMoney.toLocaleString('tr-TR')} € ödül geliriyle yeni sezona giriyor.`,
        clubId: state.userClubId,
        read: false,
      },
      ...state.news,
    ].slice(0, 60),
    finances: [
      {
        id: `fin_prize_s${state.seasonNumber}`,
        week: 1,
        season: nextSeasonLabel,
        label: `Sezon Sonu Derece Ödülü (${myPos}. sıra)`,
        amount: prizeMoney,
        category: 'Ödül' as const,
      },
      ...state.finances,
    ].slice(0, 100),
    history: [historyEntry, ...state.history],
    isSacked: false,
    lastSavedAt: new Date().toISOString(),
  };
}

export interface TransferEvaluation {
  accepted: boolean;
  reason: string;
  counterFee?: number;
}

export function evaluateTransferOffer(
  player: Player,
  buyingClub: Club,
  sellingClub: Club | null,
  offeredFee: number,
  offeredWage: number,
  isLoan: boolean
): TransferEvaluation {
  if (isLoan) {
    if (buyingClub.balance < offeredWage * 4) {
      return { accepted: false, reason: 'Kulüp kasası haftalık maaş taahhüdünü karşılamak için yetersiz.' };
    }
    const loanAcceptable = player.isLoanListed || player.age <= 24 || player.overall < 76;
    if (!loanAcceptable && offeredFee < player.marketValue * 0.15) {
      return {
        accepted: false,
        reason: `${sellingClub?.name ?? 'Kulüp'}, as kadro oyuncusu için en az ${Math.round(player.marketValue * 0.15).toLocaleString('tr-TR')} € kiralama bedeli istiyor.`,
        counterFee: Math.round(player.marketValue * 0.15),
      };
    }
    if (offeredWage < player.wage * 0.85) {
      return {
        accepted: false,
        reason: `${player.name}, mevcut haftalık maaşının (%85 altı) düşmesini kabul etmiyor.`,
      };
    }
    return {
      accepted: true,
      reason: `${sellingClub?.name ?? 'Kulüp'} ve ${player.name} sezon sonuna kadar kiralık transferi kabul etti!`,
    };
  }

  // Permanent transfer
  if (offeredFee > buyingClub.transferBudget) {
    return { accepted: false, reason: 'Teklif edilen bonservis mevcut transfer bütçenizi aşıyor.' };
  }

  if (!sellingClub) {
    // Free agent
    if (offeredWage < player.wage * 0.9) {
      return {
        accepted: false,
        reason: `${player.name} en az ${Math.round(player.wage * 0.9).toLocaleString('tr-TR')} € haftalık maaş talep ediyor.`,
      };
    }
    return {
      accepted: true,
      reason: `Serbest statüdeki ${player.name} sözleşme şartlarını kabul ederek kadroya katıldı!`,
    };
  }

  const premium = player.isTransferListed ? 0.85 : player.overall >= 81 ? 1.25 : 1.08;
  const requiredFee = Math.round((player.marketValue * premium) / 50_000) * 50_000;

  if (offeredFee < requiredFee * 0.88) {
    return {
      accepted: false,
      reason: `${sellingClub.name} bu teklifi düşük buldu. Talep edilen bonservis: ${requiredFee.toLocaleString('tr-TR')} €.`,
      counterFee: requiredFee,
    };
  }

  const wageFloor = Math.round(player.wage * (buyingClub.reputation >= sellingClub.reputation ? 0.95 : 1.1));
  if (offeredWage < wageFloor) {
    return {
      accepted: false,
      reason: `${player.name} kişisel şartlarda en az ${wageFloor.toLocaleString('tr-TR')} € haftalık maaş istiyor.`,
    };
  }

  if (buyingClub.reputation + 14 < sellingClub.reputation && offeredFee < requiredFee * 1.15) {
    return {
      accepted: false,
      reason: `${player.name}, kulüp itibarı farkı nedeniyle ancak daha yüksek bir bonservis/maaş paketiyle ikna edilebilir.`,
      counterFee: Math.round((requiredFee * 1.15) / 50_000) * 50_000,
    };
  }

  return {
    accepted: true,
    reason: `${sellingClub.name} bonservisi onayladı, ${player.name} imzayı attı!`,
  };
}

function simulateAiClubTransfers(
  clubs: Record<string, Club>,
  players: Record<string, Player>,
  userClubId: string,
  week: number,
  seasonLabel: string
): {
  clubs: Record<string, Club>;
  players: Record<string, Player>;
  transferNews: NewsItem[];
} {
  const nextClubs = { ...clubs };
  const nextPlayers = { ...players };
  const transferNews: NewsItem[] = [];

  // Active transfer windows: weeks 1-9 and 18-24 (2 transfers/week), otherwise ~45% chance of 1 deal
  const inWindow = (week >= 1 && week <= 9) || (week >= 18 && week <= 24);
  const attempts = inWindow ? 2 : Math.random() < 0.45 ? 1 : 0;
  if (attempts === 0) return { clubs: nextClubs, players: nextPlayers, transferNews };

  const aiClubs = Object.values(nextClubs).filter((c) => c.id !== userClubId);

  for (let i = 0; i < attempts; i++) {
    const buyers = aiClubs
      .filter((c) => {
        const count = Object.values(nextPlayers).filter((p) => p.clubId === c.id).length;
        return count < 26 && c.transferBudget >= 800_000;
      })
      .sort(() => Math.random() - 0.5);

    if (buyers.length === 0) break;
    const buyer = buyers[0];

    // Pick candidate: either free agent or non-user club player within buyer's budget
    const candidates = Object.values(nextPlayers).filter((p) => {
      if (p.clubId === buyer.id || p.clubId === userClubId) return false;
      if (p.injuryWeeks > 0) return false;
      if (p.clubId === null) return p.overall >= 68;
      const sellerCount = Object.values(nextPlayers).filter((sp) => sp.clubId === p.clubId).length;
      if (sellerCount <= 17) return false;
      const seller = nextClubs[p.clubId];
      if (!seller) return false;
      const maxFee = p.marketValue * (p.isTransferListed ? 0.9 : 1.1);
      return maxFee <= buyer.transferBudget * 0.85 && p.overall >= 69 && buyer.reputation >= seller.reputation - 18;
    });

    if (candidates.length === 0) continue;

    // Prefer transfer-listed or strong targets fitting budget
    candidates.sort((a, b) => {
      const aScore = a.overall + (a.isTransferListed ? 6 : 0) + (a.clubId === null ? 3 : 0);
      const bScore = b.overall + (b.isTransferListed ? 6 : 0) + (b.clubId === null ? 3 : 0);
      return bScore - aScore;
    });

    const topPool = candidates.slice(0, Math.min(8, candidates.length));
    const target = topPool[Math.floor(Math.random() * topPool.length)];
    const seller = target.clubId ? nextClubs[target.clubId] : null;

    const fee = seller
      ? Math.round((target.marketValue * (target.isTransferListed ? 0.9 : 1.05)) / 50_000) * 50_000
      : 0;

    if (fee > buyer.transferBudget) continue;

    nextPlayers[target.id] = {
      ...target,
      clubId: buyer.id,
      isTransferListed: false,
      isLoanListed: false,
      contractYears: Math.max(2, target.contractYears),
      morale: Math.min(95, target.morale + 6),
    };

    const buyerRoster = Object.values(nextPlayers).filter((p) => p.clubId === buyer.id);
    const buyerLineup = autoSelectLineup(buyerRoster, buyer.tactics.formation);
    nextClubs[buyer.id] = {
      ...buyer,
      transferBudget: Math.max(0, buyer.transferBudget - fee),
      balance: buyer.balance - fee,
      startingXIIds: buyerLineup.startingXIIds,
      benchIds: buyerLineup.benchIds,
    };

    if (seller) {
      const sellerRoster = Object.values(nextPlayers).filter((p) => p.clubId === seller.id);
      const sellerLineup = autoSelectLineup(sellerRoster, seller.tactics.formation);
      nextClubs[seller.id] = {
        ...seller,
        transferBudget: seller.transferBudget + fee,
        balance: seller.balance + fee,
        startingXIIds: sellerLineup.startingXIIds,
        benchIds: sellerLineup.benchIds,
      };
    }

    transferNews.push({
      id: `news_ai_tr_${week}_${target.id}_${i}`,
      week,
      season: seasonLabel,
      category: 'Transfer',
      title: seller
        ? `${buyer.name}, ${seller.name} forması giyen ${target.name} ile anlaştı`
        : `${buyer.name}, serbest oyuncu ${target.name}'i kadrosuna kattı`,
      summary: seller
        ? `${buyer.name}, ${target.name} transferi için ${seller.name} kulübüne ${fee.toLocaleString('tr-TR')} € bonservis ödedi.`
        : `${target.name}, bedelsiz olarak ${buyer.name} ile sözleşme imzaladı.`,
      clubId: buyer.id,
      read: false,
    });
  }

  return { clubs: nextClubs, players: nextPlayers, transferNews };
}

function generateWeeklyIncomingOffers(
  clubs: Record<string, Club>,
  players: Record<string, Player>,
  userClubId: string,
  nextWeek: number,
  seasonLabel: string,
  existingOffers: IncomingTransferOffer[],
  forceSeed = false
): { newOffers: IncomingTransferOffer[]; offerNews: NewsItem[] } {
  const newOffers: IncomingTransferOffer[] = [];
  const offerNews: NewsItem[] = [];

  const userRoster = Object.values(players).filter((p) => p.clubId === userClubId);
  if (userRoster.length <= 15 || existingOffers.length >= 5) {
    return { newOffers, offerNews };
  }

  const alreadyTargeted = new Set(existingOffers.map((o) => o.playerId));
  const listedCandidates = userRoster.filter(
    (p) => p.isTransferListed && !alreadyTargeted.has(p.id) && p.injuryWeeks === 0
  );
  const starOrYouthCandidates = userRoster.filter(
    (p) =>
      !p.isTransferListed &&
      !alreadyTargeted.has(p.id) &&
      (p.overall >= 71 || p.potential >= 78) &&
      p.injuryWeeks === 0
  );

  const pool = [...listedCandidates, ...starOrYouthCandidates];
  if (pool.length === 0) return { newOffers, offerNews };

  const inWindow = (nextWeek >= 1 && nextWeek <= 9) || (nextWeek >= 18 && nextWeek <= 24);
  const shouldBid = forceSeed || listedCandidates.length > 0 || inWindow || Math.random() < 0.65;
  if (!shouldBid) return { newOffers, offerNews };

  const bidCount = !forceSeed && (listedCandidates.length >= 2 || (inWindow && existingOffers.length < 3)) ? 2 : 1;
  const usedIds = new Set<string>();

  for (let i = 0; i < bidCount; i++) {
    const remainingListed = listedCandidates.filter((p) => !usedIds.has(p.id));
    const remainingRegular = starOrYouthCandidates.filter((p) => !usedIds.has(p.id));
    const target =
      remainingListed.length > 0
        ? remainingListed[Math.floor(Math.random() * remainingListed.length)]
        : remainingRegular.length > 0
        ? remainingRegular[Math.floor(Math.random() * remainingRegular.length)]
        : null;

    if (!target) break;
    usedIds.add(target.id);

    const offer = createSingleIncomingOffer(clubs, userClubId, target, nextWeek, [
      ...existingOffers,
      ...newOffers,
    ]);
    if (offer) {
      newOffers.push(offer);
      const buyer = clubs[offer.buyingClubId];
      offerNews.push({
        id: `news_offer_${offer.id}`,
        week: nextWeek,
        season: seasonLabel,
        category: 'Transfer',
        title: `${buyer.name}, ${target.name} için resmi teklif yaptı`,
        summary: `${buyer.name}, ${target.name} transferi için kulübünüze ${offer.offeredFee.toLocaleString('tr-TR')} € bonservis teklifi iletti.`,
        clubId: userClubId,
        read: false,
      });
    }
  }

  return { newOffers, offerNews };
}

function createSingleIncomingOffer(
  clubs: Record<string, Club>,
  userClubId: string,
  player: Player,
  week: number,
  existingOffers: IncomingTransferOffer[]
): IncomingTransferOffer | null {
  const existingClubIds = new Set(
    existingOffers.filter((o) => o.playerId === player.id).map((o) => o.buyingClubId)
  );

  const otherClubs = Object.values(clubs)
    .filter((c) => c.id !== userClubId && !existingClubIds.has(c.id))
    .sort((a, b) => b.transferBudget - a.transferBudget);

  if (otherClubs.length === 0) return null;

  const affordableClubs = otherClubs.filter((c) => c.transferBudget >= player.marketValue * 0.85);
  const candidatePool = affordableClubs.length > 0 ? affordableClubs.slice(0, 5) : otherClubs.slice(0, 3);
  const buyer = candidatePool[Math.floor(Math.random() * candidatePool.length)];

  const multiplier = player.isTransferListed
    ? 0.92 + Math.random() * 0.16
    : 1.02 + Math.random() * 0.22;

  const rawFee = Math.round((player.marketValue * multiplier) / 50_000) * 50_000;
  const offeredFee = Math.max(150_000, rawFee);

  return {
    id: `offer_${player.id}_${buyer.id}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    playerId: player.id,
    buyingClubId: buyer.id,
    offeredFee,
    week,
  };
}

export function generateOfferForOwnPlayer(
  state: CareerState,
  playerId: string
): IncomingTransferOffer | null {
  const player = state.players[playerId];
  if (!player || player.clubId !== state.userClubId) return null;

  const ownCount = Object.values(state.players).filter((p) => p.clubId === state.userClubId).length;
  if (ownCount <= 15) return null;

  return createSingleIncomingOffer(
    state.clubs,
    state.userClubId,
    player,
    state.currentWeek,
    state.incomingOffers ?? []
  );
}

export function negotiateIncomingOffer(
  offer: IncomingTransferOffer,
  player: Player,
  buyingClub: Club
): { accepted: boolean; revisedFee?: number; withdrawn: boolean; message: string } {
  const requestedFee = Math.round((offer.offeredFee * 1.15) / 50_000) * 50_000;
  const maxWilling = Math.round((player.marketValue * (player.isTransferListed ? 1.15 : 1.35)) / 50_000) * 50_000;

  if (requestedFee <= maxWilling && (buyingClub.transferBudget >= requestedFee || Math.random() < 0.72)) {
    return {
      accepted: true,
      revisedFee: requestedFee,
      withdrawn: false,
      message: `${buyingClub.name}, ${requestedFee.toLocaleString('tr-TR')} € karşı teklifinizi kabul etti!`,
    };
  }

  return {
    accepted: false,
    withdrawn: true,
    message: `${buyingClub.name}, talep edilen ${requestedFee.toLocaleString('tr-TR')} € bedeli yüksek bularak masadan kalktı.`,
  };
}
