import {
  autoSelectLineup,
  buildInitialSuperLigData,
  calcMarketValue,
  createRegenFromPlayer,
  makeAttributes,
} from '../data/superLig2025_26';
import {
  CareerState,
  Club,
  FinanceRecord,
  Fixture,
  IncomingTransferOffer,
  LeagueStandingRow,
  ManagerJobOffer,
  NewsItem,
  Player,
  Position,
  SeasonHistoryEntry,
  TeamTrainingFocus,
  TrainingFocus,
  TrainingIntensity,
  TrophyRecord,
} from '../types/game';
import { simulateFullMatch } from './matchEngine';
import { getLeagueName } from '../utils/format';

export const ACTIVE_LEAGUE_IDS = [
  'tr-super-lig',
  'tr-1-lig',
  'tr-2-lig-beyaz',
  'tr-2-lig-kirmizi',
  'en-premier-league',
  'es-la-liga',
  'it-serie-a',
  'de-bundesliga',
  'fr-ligue-1',
] as const;

export const EUROPEAN_LEAGUE_IDS = new Set<string>([
  'en-premier-league',
  'es-la-liga',
  'it-serie-a',
  'de-bundesliga',
  'fr-ligue-1',
]);

export function isEuropeanLeagueId(leagueId: string): boolean {
  return EUROPEAN_LEAGUE_IDS.has(leagueId);
}

export function getLeagueTotalWeeks(leagueId: string): number {
  return leagueId === 'tr-1-lig' ||
    leagueId === 'en-premier-league' ||
    leagueId === 'es-la-liga' ||
    leagueId === 'it-serie-a'
    ? 38
    : 34;
}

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

  const chosen = clubs[userClubId];
  const userLeagueId = chosen.leagueId;
  const leagueName = getLeagueName(userLeagueId);
  const totalWeeks = getLeagueTotalWeeks(userLeagueId);
  const leagueTeamCount = Object.values(clubs).filter((c) => c.leagueId === userLeagueId).length;

  const fixtures = ACTIVE_LEAGUE_IDS.flatMap((lid) => {
    const ids = Object.values(clubs)
      .filter((c) => c.leagueId === lid)
      .map((c) => c.id);
    return ids.length > 1 ? generateDoubleRoundRobinFixtures(ids, lid) : [];
  });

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
      title: `2026-27 ${leagueName} sezonu başlıyor`,
      summary: `${leagueName} bünyesindeki ${leagueTeamCount} kulübün ${totalWeeks} hafta boyunca mücadele edeceği yeni sezonda transfer penceresi açık.`,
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

  const cupFixtures = createSeasonCupFixtures(clubs, userLeagueId, 1, userClubId);

  return {
    saveId: `save_${Date.now()}`,
    managerName: cleanManager,
    userClubId,
    leagueId: userLeagueId,
    seasonLabel: '2026-27',
    seasonNumber: 1,
    currentWeek: 1,
    totalWeeks,
    clubs,
    players,
    fixtures,
    cupFixtures,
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
    trophies: [],
    incomingOffers: initialOffersResult.newOffers,
    managerJobOffers: [],
    trainingDurationChoice: 3,
    activeTrainingProgram: null,
    isSacked: false,
    lastSavedAt: new Date().toISOString(),
  };
}

export function computeStandings(
  clubs: Record<string, Club>,
  fixtures: Fixture[],
  leagueId?: string
): LeagueStandingRow[] {
  const rows: Record<string, LeagueStandingRow> = {};

  Object.values(clubs)
    .filter((c) => !leagueId || c.leagueId === leagueId)
    .forEach((c) => {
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
    .filter(
      (f) =>
        f.played &&
        f.homeGoals !== null &&
        f.awayGoals !== null &&
        (!leagueId || f.leagueId === leagueId)
    )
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

      const isEuro = isEuropeanLeagueId(myClub.leagueId);
      const ticketPrice = isEuro
        ? 46
        : myClub.leagueId === 'tr-super-lig'
        ? 28
        : myClub.leagueId === 'tr-1-lig'
        ? 16
        : 10;
      const winBonusAmt = isEuro
        ? 550_000
        : myClub.leagueId === 'tr-super-lig'
        ? 220_000
        : myClub.leagueId === 'tr-1-lig'
        ? 95_000
        : 45_000;
      const drawBonusAmt = isEuro
        ? 180_000
        : myClub.leagueId === 'tr-super-lig'
        ? 75_000
        : myClub.leagueId === 'tr-1-lig'
        ? 35_000
        : 18_000;

      const ticketIncome = isHome ? (fix.attendance ?? 12000) * ticketPrice : 0;
      const winBonus = myGoals > oppGoals ? winBonusAmt : myGoals === oppGoals ? drawBonusAmt : 0;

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
          label: `Yayın & Puan Primi (${week}. Hafta)`,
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

  // Ensure AI clubs pick valid lineups for the week (single O(P) pass instead of 74x full scans)
  const playersByClub: Record<string, Player[]> = {};
  for (const p of Object.values(nextPlayers)) {
    if (!p.clubId) continue;
    (playersByClub[p.clubId] ??= []).push(p);
  }
  Object.values(nextClubs).forEach((c) => {
    if (c.id !== state.userClubId) {
      const clubPs = playersByClub[c.id] ?? [];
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
    const isAiOnly = f.homeClubId !== state.userClubId && f.awayClubId !== state.userClubId;
    const sim = simulateFullMatch(
      f,
      nextClubs[f.homeClubId],
      nextClubs[f.awayClubId],
      nextPlayers,
      isAiOnly
    );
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
  const userWageTotal = (playersByClub[state.userClubId] ?? []).reduce(
    (acc, p) => acc + p.wage,
    0
  );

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
  const standings = computeStandings(nextClubs, nextFixtures, state.leagueId);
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

  // If user is in an 18-team division (34 weeks) and season just ended, complete TFF 1. Lig weeks 35..38 cleanly
  let finalFixtures = nextFixtures;
  if (week === state.totalWeeks && state.totalWeeks < 38) {
    for (let extraW = state.totalWeeks + 1; extraW <= 38; extraW++) {
      const extraSimBatch: Fixture[] = [];
      finalFixtures = finalFixtures.map((f) => {
        if (f.week !== extraW || f.played) return f;
        const sim = simulateFullMatch(
          f,
          nextClubs[f.homeClubId],
          nextClubs[f.awayClubId],
          nextPlayers,
          true
        );
        extraSimBatch.push(sim);
        return sim;
      });
      if (extraSimBatch.length > 0) {
        const extraPost = applyMatchResultsToPlayersAndClubs(
          extraSimBatch,
          nextClubs,
          nextPlayers,
          state.userClubId,
          extraW,
          state.seasonLabel
        );
        nextClubs = extraPost.clubs;
        nextPlayers = extraPost.players;
      }
    }
  }

  // Strip heavy transient playerRatings from stored league fixtures once stats are committed
  finalFixtures = finalFixtures.map((f) =>
    f.played && f.playerRatings ? { ...f, playerRatings: undefined } : f
  );

  // If season just ended (final week) or manager got sacked, award trophies & generate year-end manager job offers
  let nextTrophies = [...(state.trophies ?? [])];
  let nextJobOffers = state.managerJobOffers ?? [];

  if (week === state.totalWeeks || isSacked) {
    if (week === state.totalWeeks) {
      const leagueCompMap: Record<string, TrophyRecord['competition']> = {
        'tr-super-lig': 'Süper Lig',
        'tr-1-lig': 'TFF 1. Lig',
        'tr-2-lig-beyaz': 'TFF 2. Lig Beyaz Grup',
        'tr-2-lig-kirmizi': 'TFF 2. Lig Kırmızı Grup',
        'en-premier-league': 'Premier League',
        'es-la-liga': 'LaLiga',
        'it-serie-a': 'Serie A',
        'de-bundesliga': 'Bundesliga',
        'fr-ligue-1': 'Ligue 1',
      };
      for (const lid of ACTIVE_LEAGUE_IDS) {
        const divStandings = computeStandings(nextClubs, finalFixtures, lid);
        const champId = divStandings[0]?.clubId;
        const champClub = champId ? nextClubs[champId] : undefined;
        if (champClub) {
          nextTrophies = [
            ...nextTrophies,
            {
              seasonLabel: state.seasonLabel,
              competition: leagueCompMap[lid] ?? 'Süper Lig',
              clubId: champClub.id,
              clubName: champClub.name,
              wonByUser: champClub.id === state.userClubId,
            },
          ];
        }
      }
    }

    nextJobOffers = generateManagerJobOffers(
      nextClubs,
      state.userClubId,
      myPos,
      nextClubs[state.userClubId].targetMinPosition,
      nextTrophies,
      state.seasonLabel,
      isSacked
    );

    if (nextJobOffers.length > 0) {
      extraNews.push({
        id: `news_job_offers_s${state.seasonNumber}_w${week}`,
        week,
        season: state.seasonLabel,
        category: 'Yönetim',
        title: `Diğer kulüplerden ${nextJobOffers.length} teknik direktörlük teklifi geldi!`,
        summary: `${nextJobOffers
          .map((o) => nextClubs[o.clubId].name)
          .join(', ')} kulüpleri sezon performansınız sonrası sizinle çalışmak istiyor.`,
        clubId: state.userClubId,
        read: false,
      });
    }
  }

  let nextState: CareerState = {
    ...state,
    currentWeek: week + 1,
    clubs: nextClubs,
    players: nextPlayers,
    fixtures: finalFixtures,
    trophies: nextTrophies,
    incomingOffers: [...newOffers, ...activeExistingOffers].slice(0, 8),
    managerJobOffers: nextJobOffers,
    news: [...offerNews, ...aiTransfers.transferNews, ...extraNews, ...state.news].slice(0, 60),
    finances: [...newFinances, ...state.finances].slice(0, 100),
    isSacked,
    lastSavedAt: new Date().toISOString(),
  };

  nextState = processMatchTrainingTick(nextState);
  return autoResolveAiOnlyCupBatches(nextState);
}

function transitionToNextSeason(
  state: CareerState,
  targetClubId: string,
  budgetOverride?: number
): CareerState {
  const superStandings = computeStandings(state.clubs, state.fixtures, 'tr-super-lig');
  const lig1Standings = computeStandings(state.clubs, state.fixtures, 'tr-1-lig');
  const lig2BeyazStandings = computeStandings(state.clubs, state.fixtures, 'tr-2-lig-beyaz');
  const lig2KirmiziStandings = computeStandings(state.clubs, state.fixtures, 'tr-2-lig-kirmizi');

  const plStandings = computeStandings(state.clubs, state.fixtures, 'en-premier-league');
  const laStandings = computeStandings(state.clubs, state.fixtures, 'es-la-liga');
  const itStandings = computeStandings(state.clubs, state.fixtures, 'it-serie-a');
  const deStandings = computeStandings(state.clubs, state.fixtures, 'de-bundesliga');
  const frStandings = computeStandings(state.clubs, state.fixtures, 'fr-ligue-1');

  const userDivStandings = computeStandings(state.clubs, state.fixtures, state.leagueId);
  const championRow = userDivStandings[0];
  const championClub = state.clubs[championRow.clubId];
  const myPos = userDivStandings.findIndex((r) => r.clubId === state.userClubId) + 1;
  const myRow = userDivStandings[myPos - 1];
  const prevClub = state.clubs[state.userClubId];

  const divClubIds = new Set(
    Object.values(state.clubs)
      .filter((c) => c.leagueId === state.leagueId)
      .map((c) => c.id)
  );
  const topScorer = Object.values(state.players)
    .filter((p) => p.clubId && divClubIds.has(p.clubId))
    .sort((a, b) => b.goals - a.goals)[0];

  const isEuro = isEuropeanLeagueId(state.leagueId);
  const tierPrizeMult = isEuro
    ? 1.9
    : state.leagueId === 'tr-super-lig'
    ? 1
    : state.leagueId === 'tr-1-lig'
    ? 0.35
    : 0.14;
  const divSize = Math.max(18, userDivStandings.length);
  const prizeMoney = Math.max(
    isEuro ? 4_500_000 : state.leagueId === 'tr-super-lig' ? 2_000_000 : state.leagueId === 'tr-1-lig' ? 650_000 : 250_000,
    Math.round((divSize + 1 - myPos) * 1_250_000 * tierPrizeMult)
  );

  // Determine Promotion & Relegation moves across Turkish divisions (18 / 20 / 18 / 18)
  const nextLeagueByClubId: Record<string, string> = {};
  Object.values(state.clubs).forEach((c) => {
    nextLeagueByClubId[c.id] = c.leagueId;
  });
  const promotedToSuper = new Set<string>();
  const relegatedTo1Lig = new Set<string>();
  const promotedTo1Lig = new Set<string>();
  const relegatedTo2Lig = new Set<string>();

  if (superStandings.length >= 18 && lig1Standings.length >= 20) {
    superStandings.slice(15, 18).forEach((r) => {
      nextLeagueByClubId[r.clubId] = 'tr-1-lig';
      relegatedTo1Lig.add(r.clubId);
    });
    lig1Standings.slice(0, 3).forEach((r) => {
      nextLeagueByClubId[r.clubId] = 'tr-super-lig';
      promotedToSuper.add(r.clubId);
    });
  }
  if (
    lig1Standings.length >= 20 &&
    lig2BeyazStandings.length >= 18 &&
    lig2KirmiziStandings.length >= 18
  ) {
    lig1Standings.slice(16, 18).forEach((r) => {
      nextLeagueByClubId[r.clubId] = 'tr-2-lig-beyaz';
      relegatedTo2Lig.add(r.clubId);
    });
    lig1Standings.slice(18, 20).forEach((r) => {
      nextLeagueByClubId[r.clubId] = 'tr-2-lig-kirmizi';
      relegatedTo2Lig.add(r.clubId);
    });
    lig2BeyazStandings.slice(0, 2).forEach((r) => {
      nextLeagueByClubId[r.clubId] = 'tr-1-lig';
      promotedTo1Lig.add(r.clubId);
    });
    lig2KirmiziStandings.slice(0, 2).forEach((r) => {
      nextLeagueByClubId[r.clubId] = 'tr-1-lig';
      promotedTo1Lig.add(r.clubId);
    });
  }

  let outcome: SeasonHistoryEntry['outcome'] = 'Orta Sıra';
  if (state.isSacked) outcome = 'Görevden Alındı';
  else if (myPos === 1) outcome = 'Şampiyon';
  else if (isEuro && (state.leagueId === 'fr-ligue-1' ? myPos <= 2 : myPos <= 3)) outcome = 'Şampiyonlar Ligi';
  else if (isEuro && myPos <= 6) outcome = 'Avrupa Kupası';
  else if (state.leagueId === 'tr-1-lig' && myPos <= 3) outcome = 'Üst Lige Yükseldi';
  else if (
    (state.leagueId === 'tr-2-lig-beyaz' || state.leagueId === 'tr-2-lig-kirmizi') &&
    myPos <= 2
  ) {
    outcome = 'Üst Lige Yükseldi';
  } else if (state.leagueId === 'tr-super-lig' && myPos <= 2) outcome = 'Şampiyonlar Ligi';
  else if (state.leagueId === 'tr-super-lig' && myPos <= 4) outcome = 'Avrupa Kupası';
  else if (myPos <= prevClub.targetMinPosition) outcome = 'Hedef Tamamlandı';
  else if (state.leagueId === 'tr-super-lig' && myPos >= 16) outcome = 'Küme Düştü';
  else if (state.leagueId === 'tr-1-lig' && myPos >= 17) outcome = 'Küme Düştü';
  else if (isEuro && myPos > userDivStandings.length - 3) outcome = 'Küme Düştü';

  const historyEntry: SeasonHistoryEntry = {
    seasonLabel: state.seasonLabel,
    clubId: prevClub.id,
    clubName: prevClub.name,
    finalPosition: myPos,
    points: myRow?.points ?? 0,
    championClubName: championClub.name,
    topScorerName: topScorer?.name ?? '-',
    topScorerGoals: topScorer?.goals ?? 0,
    prizeMoney,
    outcome,
  };

  const nextPlayers: Record<string, Player> = {};
  const userRegenNotices: string[] = [];

  Object.values(state.players).forEach((p) => {
    let nextClubId = p.clubId;
    if (p.onLoanFromClubId !== undefined && p.onLoanFromClubId !== null) {
      nextClubId = p.onLoanFromClubId;
    }

    // Age 35+ automatic retirement -> young (17-18) & lower-OVR regen
    if (p.age >= 35) {
      const retireProb =
        p.age === 35 ? 0.3 : p.age === 36 ? 0.5 : p.age === 37 ? 0.72 : p.age === 38 ? 0.88 : 1.0;
      if (Math.random() < retireProb) {
        const regen = createRegenFromPlayer({ ...p, clubId: nextClubId });
        nextPlayers[p.id] = {
          ...regen,
          onLoanFromClubId: null,
          loanWeeksRemaining: 0,
        };
        if (nextClubId === targetClubId) {
          userRegenNotices.push(`${p.name} (${p.age}) emekli oldu -> ${regen.age} yaş (${regen.overall} OVL)`);
        }
        return;
      }
    }

    let nextOvr = p.overall;
    if (p.age <= 23 && p.overall < p.potential) {
      nextOvr = Math.min(p.potential, p.overall + 2);
    } else if (p.age >= 32) {
      nextOvr = Math.max(54, p.overall - 1);
    }

    const nextAge = p.age + 1;
    const nextValue =
      nextOvr !== p.overall ? calcMarketValue(nextOvr, nextAge, p.potential) : p.marketValue;

    nextPlayers[p.id] = {
      ...p,
      age: nextAge,
      overall: nextOvr,
      marketValue: nextValue,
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
      seasonTrainingGains: 0,
    };
  });

  const nextClubs: Record<string, Club> = {};
  Object.values(state.clubs).forEach((c) => {
    const isPrevUser = c.id === state.userClubId;
    const isNewUser = c.id === targetClubId;
    const nextLeagueId = nextLeagueByClubId[c.id] ?? c.leagueId;
    const clubTierMult = isEuropeanLeagueId(nextLeagueId)
      ? 1.9
      : nextLeagueId === 'tr-super-lig'
      ? 1
      : nextLeagueId === 'tr-1-lig'
      ? 0.35
      : 0.14;
    const bonus = isPrevUser
      ? prizeMoney
      : Math.round((3_500_000 + c.reputation * 60_000) * clubTierMult);

    const clubPs = Object.values(nextPlayers).filter((p) => p.clubId === c.id);
    const { startingXIIds, benchIds } = autoSelectLineup(clubPs, c.tactics.formation);
    const baseTransferBudget = Math.max(
      c.transferBudget,
      Math.round((bonus * 0.75 + c.reputation * 90_000) * clubTierMult)
    );

    let nextObjective = c.seasonObjective;
    let nextTargetPos = c.targetMinPosition;
    let nextRep = c.reputation;
    if (promotedToSuper.has(c.id)) {
      nextObjective = "Süper Lig'de Kalıcı Olmak";
      nextTargetPos = 14;
      nextRep = Math.min(90, c.reputation + 2);
    } else if (relegatedTo1Lig.has(c.id)) {
      nextObjective = "Süper Lig'e Yeniden Yükselmek";
      nextTargetPos = 3;
      nextRep = Math.max(58, c.reputation - 2);
    } else if (promotedTo1Lig.has(c.id)) {
      nextObjective = "TFF 1. Lig'de Kalıcı Olmak";
      nextTargetPos = 14;
      nextRep = Math.min(82, c.reputation + 2);
    } else if (relegatedTo2Lig.has(c.id)) {
      nextObjective = "TFF 1. Lig'e Yeniden Yükselmek";
      nextTargetPos = 2;
      nextRep = Math.max(56, c.reputation - 2);
    }

    nextClubs[c.id] = {
      ...c,
      leagueId: nextLeagueId,
      reputation: nextRep,
      seasonObjective: nextObjective,
      targetMinPosition: nextTargetPos,
      managerName: isNewUser ? state.managerName : isPrevUser && !isNewUser ? 'Yeni Teknik Direktör' : c.managerName,
      balance: c.balance + bonus,
      transferBudget: isNewUser && budgetOverride ? Math.max(baseTransferBudget, budgetOverride) : baseTransferBudget,
      boardConfidence: isNewUser ? 82 : c.boardConfidence,
      fanSatisfaction: isNewUser ? (myPos <= c.targetMinPosition || targetClubId !== state.userClubId ? 82 : 70) : c.fanSatisfaction,
      startingXIIds,
      benchIds,
    };
  });

  const nextStartYear = 2026 + state.seasonNumber;
  const nextSeasonLabel = `${nextStartYear}-${String((nextStartYear + 1) % 100).padStart(2, '0')}`;
  const nextFixtures = ACTIVE_LEAGUE_IDS.flatMap((lid) => {
    const ids = Object.values(nextClubs)
      .filter((c) => c.leagueId === lid)
      .map((c) => c.id);
    return ids.length > 1 ? generateDoubleRoundRobinFixtures(ids, lid) : [];
  });

  const targetClub = nextClubs[targetClubId];
  const nextUserLeagueId = targetClub.leagueId;
  const nextTotalWeeks = getLeagueTotalWeeks(nextUserLeagueId);
  const superCupChampionId = superStandings[0]?.clubId ?? championClub.id;
  const cupTrophy = (state.trophies ?? [])
    .slice()
    .reverse()
    .find((t) => t.seasonLabel === state.seasonLabel && t.competition === 'Türkiye Kupası');
  const superCupRunnerUp =
    cupTrophy && cupTrophy.clubId !== superCupChampionId
      ? cupTrophy.clubId
      : superStandings[1]?.clubId ?? championClub.id;

  const uclQualifiedIds = [
    ...plStandings.slice(0, 3).map((r) => r.clubId),
    ...laStandings.slice(0, 3).map((r) => r.clubId),
    ...itStandings.slice(0, 3).map((r) => r.clubId),
    ...deStandings.slice(0, 3).map((r) => r.clubId),
    ...frStandings.slice(0, 2).map((r) => r.clubId),
    ...superStandings.slice(0, 2).map((r) => r.clubId),
  ];

  const nextCupFixtures = createSeasonCupFixtures(
    nextClubs,
    nextUserLeagueId,
    state.seasonNumber + 1,
    targetClubId,
    superCupChampionId,
    superCupRunnerUp,
    uclQualifiedIds
  );

  const switchedClub = targetClubId !== state.userClubId;
  const nextLeagueName = getLeagueName(nextUserLeagueId);

  const extraSeasonNews: NewsItem[] = [];
  if (userRegenNotices.length > 0) {
    extraSeasonNews.push({
      id: `news_regen_s${state.seasonNumber + 1}`,
      week: 1,
      season: nextSeasonLabel,
      category: 'Transfer',
      title: `Kadroda Gençleşme: ${userRegenNotices.length} tecrübeli isim emekli oldu`,
      summary: `${userRegenNotices.join(' · ')} şeklinde genç akademi yetenekleri kadroya katıldı.`,
      clubId: targetClubId,
      read: false,
    });
  }

  return {
    ...state,
    userClubId: targetClubId,
    leagueId: nextUserLeagueId,
    seasonLabel: nextSeasonLabel,
    seasonNumber: state.seasonNumber + 1,
    currentWeek: 1,
    totalWeeks: nextTotalWeeks,
    clubs: nextClubs,
    players: nextPlayers,
    fixtures: nextFixtures,
    cupFixtures: nextCupFixtures,
    managerJobOffers: [],
    activeTrainingProgram: null,
    news: [
      {
        id: `news_newseason_${state.seasonNumber + 1}`,
        week: 1,
        season: nextSeasonLabel,
        category: switchedClub ? ('Yönetim' as const) : ('Lig' as const),
        title: switchedClub
          ? `${targetClub.name}, yeni teknik direktörü ${state.managerName} ile sözleşme imzaladı!`
          : `${nextSeasonLabel} ${nextLeagueName} Sezonu Başladı!`,
        summary: switchedClub
          ? `Geçen sezonki başarısının ardından ${state.managerName}, yeni sezonda ${nextLeagueName} ekiplerinden ${targetClub.name} takımının başına geçti.`
          : promotedToSuper.has(targetClubId) || promotedTo1Lig.has(targetClubId)
          ? `Üst lige yükselme başarısının ardından ${targetClub.name}, yeni sezonda ${nextLeagueName} sahnesinde mücadele edecek!`
          : relegatedTo1Lig.has(targetClubId) || relegatedTo2Lig.has(targetClubId)
          ? `Küme düşmenin ardından ${targetClub.name}, yeni sezonda ${nextLeagueName}'de yeniden yükseliş hedefiyle başlıyor.`
          : `Geçen sezonun şampiyonu ${championClub.name} oldu. ${targetClub.name} ${prizeMoney.toLocaleString('tr-TR')} € ödül geliriyle yeni sezona giriyor.`,
        clubId: targetClubId,
        read: false,
      },
      ...extraSeasonNews,
      ...state.news,
    ].slice(0, 60),
    finances: [
      {
        id: `fin_prize_s${state.seasonNumber}`,
        week: 1,
        season: nextSeasonLabel,
        label: switchedClub
          ? `Yeni Kulüp Başlangıç Transfer Bütçesi (${targetClub.name})`
          : `Sezon Sonu Derece Ödülü (${myPos}. sıra)`,
        amount: switchedClub ? 0 : prizeMoney,
        category: 'Ödül' as const,
      },
      ...state.finances,
    ].slice(0, 100),
    history: [historyEntry, ...state.history],
    lastTrainingWeek: undefined,
    lastTrainingReport: undefined,
    isSacked: false,
    lastSavedAt: new Date().toISOString(),
  };
}

export function startNextSeason(state: CareerState): CareerState {
  return transitionToNextSeason(state, state.userClubId);
}

export function acceptManagerJobOffer(state: CareerState, offerId: string): CareerState {
  const offer = (state.managerJobOffers ?? []).find((o) => o.id === offerId);
  if (!offer || !state.clubs[offer.clubId]) return state;
  return transitionToNextSeason(state, offer.clubId, offer.offeredTransferBudget);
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

  // Active transfer windows: weeks 1-9 and 18-24 across all 9 leagues
  const inWindow = (week >= 1 && week <= 9) || (week >= 18 && week <= 24);
  const attempts = inWindow ? 6 : Math.random() < 0.7 ? 3 : 0;
  if (attempts === 0) return { clubs: nextClubs, players: nextPlayers, transferNews };

  const aiClubs = Object.values(nextClubs).filter((c) => c.id !== userClubId);
  const clubCounts: Record<string, number> = {};
  const allPlayerList = Object.values(nextPlayers);
  for (const p of allPlayerList) {
    if (p.clubId) {
      clubCounts[p.clubId] = (clubCounts[p.clubId] ?? 0) + 1;
    }
  }

  for (let i = 0; i < attempts; i++) {
    const eligibleBuyers = aiClubs.filter(
      (c) => (clubCounts[c.id] ?? 0) < 26 && c.transferBudget >= 250_000
    );
    if (eligibleBuyers.length === 0) break;
    const buyer = eligibleBuyers[Math.floor(Math.random() * eligibleBuyers.length)];

    // Pick candidate: either free agent or non-user club player within buyer's budget in O(P)
    const candidates: Player[] = [];
    for (const p of allPlayerList) {
      const cur = nextPlayers[p.id];
      if (!cur || cur.clubId === buyer.id || cur.clubId === userClubId || cur.injuryWeeks > 0) continue;
      if (cur.clubId === null) {
        if (cur.overall >= 58) candidates.push(cur);
        continue;
      }
      if ((clubCounts[cur.clubId] ?? 0) <= 17) continue;
      const seller = nextClubs[cur.clubId];
      if (!seller) continue;
      const maxFee = cur.marketValue * (cur.isTransferListed ? 0.9 : 1.1);
      if (maxFee <= buyer.transferBudget * 0.85 && cur.overall >= 58 && buyer.reputation >= seller.reputation - 14) {
        candidates.push(cur);
      }
    }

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
    clubCounts[buyer.id] = (clubCounts[buyer.id] ?? 0) + 1;
    if (seller) {
      clubCounts[seller.id] = Math.max(0, (clubCounts[seller.id] ?? 0) - 1);
    }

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

  const userClub = clubs[userClubId];
  const isUserEuro = isEuropeanLeagueId(userClub?.leagueId ?? '');
  const minStarOvr = isUserEuro
    ? 77
    : userClub?.leagueId === 'tr-super-lig'
    ? 71
    : userClub?.leagueId === 'tr-1-lig'
    ? 66
    : 60;
  const minPot = isUserEuro
    ? 82
    : userClub?.leagueId === 'tr-super-lig'
    ? 78
    : userClub?.leagueId === 'tr-1-lig'
    ? 72
    : 66;

  const alreadyTargeted = new Set(existingOffers.map((o) => o.playerId));
  const listedCandidates = userRoster.filter(
    (p) => p.isTransferListed && !alreadyTargeted.has(p.id) && p.injuryWeeks === 0
  );
  const starOrYouthCandidates = userRoster.filter(
    (p) =>
      !p.isTransferListed &&
      !alreadyTargeted.has(p.id) &&
      (p.overall >= minStarOvr || p.potential >= minPot) &&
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

  const rawFee = Math.round((player.marketValue * multiplier) / 25_000) * 25_000;
  const offeredFee = Math.max(75_000, rawFee);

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

// ============================================================================
// TÜRKİYE KUPASI, TFF SÜPER KUPA & UEFA ŞAMPİYONLAR LİGİ KNOCKOUT ENGINE
// ============================================================================

const CUP_ROUND_LABELS: Record<number, string> = {
  1: 'Türkiye Kupası · Ön Eleme',
  2: 'Türkiye Kupası · Son 16',
  3: 'Türkiye Kupası · Çeyrek Final',
  4: 'Türkiye Kupası · Yarı Final',
  5: 'Türkiye Kupası · Final',
  10: 'TFF Süper Kupa Finali',
  21: 'Şampiyonlar Ligi · Son 16',
  22: 'Şampiyonlar Ligi · Çeyrek Final',
  23: 'Şampiyonlar Ligi · Yarı Final',
  24: 'Şampiyonlar Ligi · Final',
};

const CUP_ROUND_WEEK_THRESHOLDS: Record<number, number> = {
  1: 3,   // After Week 3 (Türkiye Kupası Ön Eleme)
  21: 6,  // After Week 6 (Şampiyonlar Ligi Son 16)
  2: 7,   // After Week 7 (Türkiye Kupası Son 16)
  22: 12, // After Week 12 (Şampiyonlar Ligi Çeyrek Final)
  3: 13,  // After Week 13 (Türkiye Kupası Çeyrek Final)
  10: 17, // After Week 17 (TFF Süper Kupa)
  23: 20, // After Week 20 (Şampiyonlar Ligi Yarı Final)
  4: 22,  // After Week 22 (Türkiye Kupası Yarı Final)
  5: 28,  // After Week 28 (Türkiye Kupası Final)
  24: 29, // After Week 29 (Şampiyonlar Ligi Final)
};

function getTurkishCupEntrants(clubs: Record<string, Club>, userClubId?: string): Club[] {
  const trClubs = Object.values(clubs).filter((c) => !isEuropeanLeagueId(c.leagueId));
  if (trClubs.length <= 18) {
    return trClubs.sort((a, b) => a.reputation - b.reputation);
  }

  const superClubs = trClubs
    .filter((c) => c.leagueId === 'tr-super-lig')
    .sort((a, b) => b.reputation - a.reputation)
    .slice(0, 10);
  const lig1Clubs = trClubs
    .filter((c) => c.leagueId === 'tr-1-lig')
    .sort((a, b) => b.reputation - a.reputation)
    .slice(0, 4);
  const lig2BeyazClubs = trClubs
    .filter((c) => c.leagueId === 'tr-2-lig-beyaz' || c.leagueId === 'tr-2-lig')
    .sort((a, b) => b.reputation - a.reputation)
    .slice(0, 2);
  const lig2KirmiziClubs = trClubs
    .filter((c) => c.leagueId === 'tr-2-lig-kirmizi')
    .sort((a, b) => b.reputation - a.reputation)
    .slice(0, 2);

  const pool = [...superClubs, ...lig1Clubs, ...lig2BeyazClubs, ...lig2KirmiziClubs];
  const userClub = userClubId ? clubs[userClubId] : undefined;
  if (userClub && !isEuropeanLeagueId(userClub.leagueId) && !pool.some((c) => c.id === userClub.id)) {
    pool.pop();
    pool.push(userClub);
  }

  return pool.slice(0, 18).sort((a, b) => a.reputation - b.reputation);
}

function getDefaultUclEntrants(clubs: Record<string, Club>, userClubId?: string): Club[] {
  const all = Object.values(clubs);
  const pickTop = (lid: string, count: number) =>
    all
      .filter((c) => c.leagueId === lid)
      .sort((a, b) => b.reputation - a.reputation)
      .slice(0, count);

  const pool: Club[] = [
    ...pickTop('en-premier-league', 3),
    ...pickTop('es-la-liga', 3),
    ...pickTop('it-serie-a', 3),
    ...pickTop('de-bundesliga', 3),
    ...pickTop('fr-ligue-1', 2),
    ...pickTop('tr-super-lig', 2),
  ];

  // If user chose an elite European club or top Süper Lig contender not yet in pool (1st season convenience if rep>=84), include if top tier
  const userClub = userClubId ? clubs[userClubId] : undefined;
  if (
    userClub &&
    (isEuropeanLeagueId(userClub.leagueId) || userClub.leagueId === 'tr-super-lig') &&
    userClub.targetMinPosition <= 4 &&
    !pool.some((c) => c.id === userClub.id)
  ) {
    // Replace the lowest-rep club in the same league if possible
    const sameLeagueIdx = pool.findIndex((c) => c.leagueId === userClub.leagueId);
    if (sameLeagueIdx >= 0) {
      let lowestIdx = sameLeagueIdx;
      for (let i = 0; i < pool.length; i++) {
        if (pool[i].leagueId === userClub.leagueId && pool[i].reputation < pool[lowestIdx].reputation) {
          lowestIdx = i;
        }
      }
      pool[lowestIdx] = userClub;
    }
  }

  return pool.slice(0, 16);
}

export function createSeasonCupFixtures(
  clubs: Record<string, Club>,
  leagueId: string,
  seasonNumber: number,
  userClubId?: string,
  superCupHomeId?: string,
  superCupAwayId?: string,
  uclEntrantIds?: string[]
): Fixture[] {
  const byRepAsc = getTurkishCupEntrants(clubs, userClubId);
  const prelimClubs = byRepAsc.slice(0, 4);
  const fixtures: Fixture[] = [];

  for (let i = 0; i < 2; i++) {
    const home = prelimClubs[i];
    const away = prelimClubs[3 - i];
    if (!home || !away) continue;
    fixtures.push({
      id: `cup_s${seasonNumber}_r1_${i}`,
      leagueId,
      week: CUP_ROUND_WEEK_THRESHOLDS[1],
      competition: 'turkish_cup',
      cupRound: 1,
      cupRoundLabel: CUP_ROUND_LABELS[1],
      scheduledAfterWeek: CUP_ROUND_WEEK_THRESHOLDS[1],
      homeClubId: home.id,
      awayClubId: away.id,
      played: false,
      homeGoals: null,
      awayGoals: null,
      events: [],
    });
  }

  // TFF Süper Kupa Finali
  const scHome = superCupHomeId && clubs[superCupHomeId] ? superCupHomeId : 'galatasaray';
  const scAway =
    superCupAwayId && clubs[superCupAwayId] && superCupAwayId !== scHome
      ? superCupAwayId
      : scHome === 'fenerbahce'
      ? 'besiktas'
      : 'fenerbahce';

  if (clubs[scHome] && clubs[scAway]) {
    fixtures.push({
      id: `supercup_s${seasonNumber}_r10`,
      leagueId,
      week: CUP_ROUND_WEEK_THRESHOLDS[10],
      competition: 'super_cup',
      cupRound: 10,
      cupRoundLabel: CUP_ROUND_LABELS[10],
      scheduledAfterWeek: CUP_ROUND_WEEK_THRESHOLDS[10],
      homeClubId: scHome,
      awayClubId: scAway,
      played: false,
      homeGoals: null,
      awayGoals: null,
      events: [],
    });
  }

  // UEFA Şampiyonlar Ligi Son 16 (16 teams -> 8 ties)
  const uclPoolIds =
    uclEntrantIds && uclEntrantIds.filter((id) => Boolean(clubs[id])).length >= 16
      ? uclEntrantIds.filter((id) => Boolean(clubs[id])).slice(0, 16)
      : getDefaultUclEntrants(clubs, userClubId).map((c) => c.id);

  const shuffledUcl = [...uclPoolIds];
  for (let i = shuffledUcl.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffledUcl[i], shuffledUcl[j]] = [shuffledUcl[j], shuffledUcl[i]];
  }

  for (let i = 0; i + 1 < shuffledUcl.length; i += 2) {
    fixtures.push({
      id: `ucl_s${seasonNumber}_r21_${i / 2}`,
      leagueId: 'uefa-champions-league',
      week: CUP_ROUND_WEEK_THRESHOLDS[21],
      competition: 'champions_league',
      cupRound: 21,
      cupRoundLabel: CUP_ROUND_LABELS[21],
      scheduledAfterWeek: CUP_ROUND_WEEK_THRESHOLDS[21],
      homeClubId: shuffledUcl[i],
      awayClubId: shuffledUcl[i + 1],
      played: false,
      homeGoals: null,
      awayGoals: null,
      events: [],
    });
  }

  return fixtures;
}

export function getDueCupMatchForUser(state: CareerState): Fixture | null {
  const cups = state.cupFixtures ?? [];
  const due = cups
    .filter(
      (f) =>
        !f.played &&
        (f.scheduledAfterWeek ?? 99) < state.currentWeek &&
        (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId)
    )
    .sort((a, b) => (a.scheduledAfterWeek ?? 99) - (b.scheduledAfterWeek ?? 99));

  return due[0] ?? null;
}

function getCupFixtureWinnerId(fix: Fixture): string {
  if ((fix.homeGoals ?? 0) > (fix.awayGoals ?? 0)) return fix.homeClubId;
  if ((fix.awayGoals ?? 0) > (fix.homeGoals ?? 0)) return fix.awayClubId;
  return fix.penaltiesWinnerClubId ?? fix.homeClubId;
}

export function resolveCupTieBreaker(
  fix: Fixture,
  clubs: Record<string, Club>
): Fixture {
  if (!fix.played || fix.homeGoals === null || fix.awayGoals === null) return fix;
  if (fix.homeGoals !== fix.awayGoals || fix.penaltiesWinnerClubId) return fix;

  const home = clubs[fix.homeClubId];
  const away = clubs[fix.awayClubId];
  const homeBias = home && away ? (home.reputation - away.reputation) * 0.004 : 0;
  const homeWins = Math.random() < 0.5 + homeBias;
  const winnerId = homeWins ? fix.homeClubId : fix.awayClubId;
  const winnerName = clubs[winnerId]?.name ?? 'Ev Sahibi';

  const scores = ['4 - 3 P', '5 - 4 P', '5 - 3 P', '6 - 5 P', '3 - 2 P'];
  const penaltyScore = scores[Math.floor(Math.random() * scores.length)];

  return {
    ...fix,
    penaltiesWinnerClubId: winnerId,
    penaltyScore,
    events: [
      ...fix.events,
      {
        id: `ev_pen_${fix.id}`,
        minute: 90,
        type: 'fulltime',
        clubId: winnerId,
        text: `Penaltı atışları (${penaltyScore}) sonucunda ${winnerName} galip geldi!`,
      },
    ],
  };
}

function generateNextTurkishCupRound(
  completedFixtures: Fixture[],
  allCupFixtures: Fixture[],
  clubs: Record<string, Club>,
  leagueId: string,
  seasonNumber: number,
  completedRound: number,
  userClubId?: string
): Fixture[] {
  if (completedRound >= 5) return [];

  const nextRound = completedRound + 1;
  const roundWinners = completedFixtures.map((f) => getCupFixtureWinnerId(f));

  let entrants: string[] = [];
  if (completedRound === 1) {
    const r1ClubIds = new Set(
      completedFixtures.flatMap((f) => [f.homeClubId, f.awayClubId])
    );
    const pool = getTurkishCupEntrants(clubs, userClubId);
    const direct14 = pool
      .filter((c) => !r1ClubIds.has(c.id))
      .slice(0, 14)
      .map((c) => c.id);
    entrants = [...roundWinners, ...direct14];
  } else {
    entrants = [...roundWinners];
  }

  for (let i = entrants.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [entrants[i], entrants[j]] = [entrants[j], entrants[i]];
  }

  if (allCupFixtures.some((f) => f.competition === 'turkish_cup' && f.cupRound === nextRound)) {
    return [];
  }

  const nextFixtures: Fixture[] = [];
  for (let i = 0; i + 1 < entrants.length; i += 2) {
    nextFixtures.push({
      id: `cup_s${seasonNumber}_r${nextRound}_${i / 2}`,
      leagueId,
      week: CUP_ROUND_WEEK_THRESHOLDS[nextRound],
      competition: 'turkish_cup',
      cupRound: nextRound,
      cupRoundLabel: CUP_ROUND_LABELS[nextRound],
      scheduledAfterWeek: CUP_ROUND_WEEK_THRESHOLDS[nextRound],
      homeClubId: entrants[i],
      awayClubId: entrants[i + 1],
      played: false,
      homeGoals: null,
      awayGoals: null,
      events: [],
    });
  }

  return nextFixtures;
}

function generateNextUclRound(
  completedFixtures: Fixture[],
  allCupFixtures: Fixture[],
  seasonNumber: number,
  completedRound: number
): Fixture[] {
  if (completedRound < 21 || completedRound >= 24) return [];

  const nextRound = completedRound + 1;
  if (allCupFixtures.some((f) => f.competition === 'champions_league' && f.cupRound === nextRound)) {
    return [];
  }

  const entrants = completedFixtures.map((f) => getCupFixtureWinnerId(f));
  for (let i = entrants.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [entrants[i], entrants[j]] = [entrants[j], entrants[i]];
  }

  const nextFixtures: Fixture[] = [];
  for (let i = 0; i + 1 < entrants.length; i += 2) {
    nextFixtures.push({
      id: `ucl_s${seasonNumber}_r${nextRound}_${i / 2}`,
      leagueId: 'uefa-champions-league',
      week: CUP_ROUND_WEEK_THRESHOLDS[nextRound],
      competition: 'champions_league',
      cupRound: nextRound,
      cupRoundLabel: CUP_ROUND_LABELS[nextRound],
      scheduledAfterWeek: CUP_ROUND_WEEK_THRESHOLDS[nextRound],
      homeClubId: entrants[i],
      awayClubId: entrants[i + 1],
      played: false,
      homeGoals: null,
      awayGoals: null,
      events: [],
    });
  }

  return nextFixtures;
}

function runCupBatch(
  state: CareerState,
  targetRound: number,
  targetAfterWeek: number,
  playedUserCupFixture?: Fixture
): CareerState {
  const cupList = state.cupFixtures ?? [];
  let nextClubs = { ...state.clubs };
  let nextPlayers = { ...state.players };
  const newNews: NewsItem[] = [];
  const newFinances: FinanceRecord[] = [];
  const newTrophies: TrophyRecord[] = [...(state.trophies ?? [])];

  const completedBatch: Fixture[] = [];
  const updatedCupFixtures = cupList.map((f) => {
    if (f.cupRound !== targetRound || f.scheduledAfterWeek !== targetAfterWeek) {
      return f;
    }
    let resolved: Fixture;
    if (playedUserCupFixture && f.id === playedUserCupFixture.id) {
      resolved = resolveCupTieBreaker(playedUserCupFixture, nextClubs);
    } else if (f.played) {
      resolved = resolveCupTieBreaker(f, nextClubs);
    } else {
      const isAiOnly = f.homeClubId !== state.userClubId && f.awayClubId !== state.userClubId;
      const sim = simulateFullMatch(f, nextClubs[f.homeClubId], nextClubs[f.awayClubId], nextPlayers, isAiOnly);
      resolved = resolveCupTieBreaker(sim, nextClubs);
    }
    completedBatch.push(resolved);
    return resolved;
  });

  for (const fix of completedBatch) {
    const hg = fix.homeGoals ?? 0;
    const ag = fix.awayGoals ?? 0;

    fix.playerRatings?.forEach((pr) => {
      const p = nextPlayers[pr.playerId];
      if (!p) return;
      const isHome = p.clubId === fix.homeClubId;
      const conceded = isHome ? ag : hg;
      nextPlayers[pr.playerId] = {
        ...p,
        goals: p.goals + pr.goals,
        assists: p.assists + pr.assists,
        appearances: p.appearances + 1,
        cleanSheets: p.cleanSheets + (p.position === 'GK' && conceded === 0 ? 1 : 0),
        condition: Math.max(55, p.condition - 10),
      };
    });

    const isUserMatch = fix.homeClubId === state.userClubId || fix.awayClubId === state.userClubId;
    const winnerId = getCupFixtureWinnerId(fix);
    const winnerClub = nextClubs[winnerId];

    if (isUserMatch) {
      const isHome = fix.homeClubId === state.userClubId;
      const myClub = nextClubs[state.userClubId];
      const oppClub = nextClubs[isHome ? fix.awayClubId : fix.homeClubId];
      const won = winnerId === state.userClubId;
      const isUcl = fix.competition === 'champions_league';
      const gateIncome = isHome ? (fix.attendance ?? 28000) * (isUcl ? 55 : 26) : 0;
      const cupBonus = isUcl
        ? won
          ? fix.cupRound === 24
            ? 10_000_000
            : fix.cupRound === 23
            ? 4_500_000
            : fix.cupRound === 22
            ? 2_500_000
            : 1_500_000
          : 500_000
        : won
        ? fix.cupRound === 5
          ? 3_500_000
          : fix.cupRound === 10
          ? 1_500_000
          : 350_000
        : 75_000;

      if (gateIncome > 0) {
        newFinances.push({
          id: `fin_cup_tkt_${fix.id}`,
          week: state.currentWeek,
          season: state.seasonLabel,
          label: `${isUcl ? 'Şampiyonlar Ligi' : 'Kupa'} Bilet Geliri (${fix.cupRoundLabel} · ${oppClub.shortName})`,
          amount: gateIncome,
          category: 'Bilet',
        });
      }

      newFinances.push({
        id: `fin_cup_prz_${fix.id}`,
        week: state.currentWeek,
        season: state.seasonLabel,
        label: `${fix.cupRoundLabel} Primi`,
        amount: cupBonus,
        category: 'Ödül',
      });

      nextClubs[state.userClubId] = {
        ...myClub,
        balance: myClub.balance + gateIncome + cupBonus,
        transferBudget: myClub.transferBudget + Math.round((gateIncome + cupBonus) * 0.35),
        boardConfidence: Math.max(10, Math.min(100, myClub.boardConfidence + (won ? (isUcl ? 7 : 5) : -2))),
        fanSatisfaction: Math.max(10, Math.min(100, myClub.fanSatisfaction + (won ? (isUcl ? 8 : 6) : -3))),
      };

      const scoreStr = fix.penaltyScore ? `${hg}-${ag} (${fix.penaltyScore})` : `${hg}-${ag}`;
      newNews.push({
        id: `news_cup_${fix.id}`,
        week: state.currentWeek,
        season: state.seasonLabel,
        category: 'Maç',
        title: `${fix.cupRoundLabel}: ${nextClubs[fix.homeClubId].name} ${scoreStr} ${nextClubs[fix.awayClubId].name}`,
        summary: won
          ? `${myClub.name}, ${fix.cupRoundLabel} mücadelesinde ${oppClub.name} karşısında galip geldi!`
          : `${myClub.name}, ${fix.cupRoundLabel} maçında ${oppClub.name} karşısında turnuvaya veda etti.`,
        clubId: state.userClubId,
        read: false,
      });
    }

    // Trophy awarding for Finals
    if (fix.cupRound === 5 || fix.cupRound === 10 || fix.cupRound === 24) {
      const compName =
        fix.cupRound === 24
          ? ('UEFA Şampiyonlar Ligi' as const)
          : fix.cupRound === 5
          ? ('Türkiye Kupası' as const)
          : ('TFF Süper Kupa' as const);
      newTrophies.push({
        seasonLabel: state.seasonLabel,
        competition: compName,
        clubId: winnerId,
        clubName: winnerClub.name,
        wonByUser: winnerId === state.userClubId,
      });
      newNews.push({
        id: `news_trophy_${fix.id}`,
        week: state.currentWeek,
        season: state.seasonLabel,
        category: 'Lig',
        title: `${state.seasonLabel} ${compName} Şampiyonu: ${winnerClub.name}!`,
        summary: `${winnerClub.name}, finalde rakibini geçerek ${compName} kupasını müzesine götürdü.`,
        clubId: winnerId,
        read: false,
      });
    }
  }

  let drawnNextFixtures: Fixture[] = [];
  if (targetRound >= 1 && targetRound <= 4) {
    drawnNextFixtures = generateNextTurkishCupRound(
      completedBatch,
      updatedCupFixtures,
      nextClubs,
      state.leagueId,
      state.seasonNumber,
      targetRound,
      state.userClubId
    );
  } else if (targetRound >= 21 && targetRound <= 23) {
    drawnNextFixtures = generateNextUclRound(
      completedBatch,
      updatedCupFixtures,
      state.seasonNumber,
      targetRound
    );
  }

  const compactCupFixtures = [...updatedCupFixtures, ...drawnNextFixtures].map((f) =>
    f.played && f.playerRatings ? { ...f, playerRatings: undefined } : f
  );

  let nextState: CareerState = {
    ...state,
    clubs: nextClubs,
    players: nextPlayers,
    cupFixtures: compactCupFixtures,
    trophies: newTrophies,
    news: [...newNews, ...state.news].slice(0, 60),
    finances: [...newFinances, ...state.finances].slice(0, 100),
    lastSavedAt: new Date().toISOString(),
  };

  if (playedUserCupFixture) {
    nextState = processMatchTrainingTick(nextState);
  }

  return nextState;
}

function autoResolveAiOnlyCupBatches(state: CareerState): CareerState {
  let cur = state;
  for (let guard = 0; guard < 10; guard++) {
    const dueUnplayed = (cur.cupFixtures ?? [])
      .filter((f) => !f.played && (f.scheduledAfterWeek ?? 99) < cur.currentWeek)
      .sort((a, b) => (a.scheduledAfterWeek ?? 99) - (b.scheduledAfterWeek ?? 99));

    if (dueUnplayed.length === 0) break;

    const targetRound = dueUnplayed[0].cupRound ?? 0;
    const targetAfterWeek = dueUnplayed[0].scheduledAfterWeek ?? 99;
    const batch = dueUnplayed.filter(
      (f) => f.cupRound === targetRound && f.scheduledAfterWeek === targetAfterWeek
    );

    const includesUser = batch.some(
      (f) => f.homeClubId === cur.userClubId || f.awayClubId === cur.userClubId
    );
    if (includesUser) {
      break;
    }

    cur = runCupBatch(cur, targetRound, targetAfterWeek);
  }
  return cur;
}

export function advanceCupMatch(state: CareerState, playedUserCupFixture: Fixture): CareerState {
  const afterBatch = runCupBatch(
    state,
    playedUserCupFixture.cupRound ?? 1,
    playedUserCupFixture.scheduledAfterWeek ?? 3,
    playedUserCupFixture
  );
  return autoResolveAiOnlyCupBatches(afterBatch);
}

// ============================================================================
// YIL SONU TEKNİK DİREKTÖRLÜK TEKLİFLERİ
// ============================================================================

function isSecondLigId(leagueId: string): boolean {
  return leagueId === 'tr-2-lig-beyaz' || leagueId === 'tr-2-lig-kirmizi' || leagueId === 'tr-2-lig';
}

function generateManagerJobOffers(
  clubs: Record<string, Club>,
  userClubId: string,
  finalRank: number,
  targetMinPos: number,
  trophies: TrophyRecord[],
  seasonLabel: string,
  isSacked: boolean
): ManagerJobOffer[] {
  const userClub = clubs[userClubId];
  const wonTrophy = trophies.some((t) => t.seasonLabel === seasonLabel && t.clubId === userClubId);
  const overachieved = targetMinPos - finalRank;
  const userLeague = userClub.leagueId;
  const inSecondLig = isSecondLigId(userLeague);
  const inFirstLig = userLeague === 'tr-1-lig';
  const inEuroLeague = isEuropeanLeagueId(userLeague);

  const otherClubs = Object.values(clubs).filter((c) => c.id !== userClubId);
  let candidates: Club[] = [];

  if (inEuroLeague) {
    if (!isSacked && (finalRank <= 4 || wonTrophy || overachieved >= 4)) {
      candidates = otherClubs
        .filter(
          (c) =>
            isEuropeanLeagueId(c.leagueId) &&
            c.reputation >= Math.max(76, userClub.reputation - 3)
        )
        .sort((a, b) => b.reputation - a.reputation);
    } else if (!isSacked && finalRank <= targetMinPos + 2) {
      candidates = otherClubs
        .filter(
          (c) =>
            isEuropeanLeagueId(c.leagueId) &&
            c.reputation >= userClub.reputation - 6 &&
            c.reputation <= userClub.reputation + 5
        )
        .sort((a, b) => b.reputation - a.reputation);
    } else {
      candidates = otherClubs
        .filter(
          (c) =>
            isEuropeanLeagueId(c.leagueId) &&
            c.reputation <= Math.max(78, userClub.reputation)
        )
        .sort((a, b) => b.reputation - a.reputation);
    }
  } else if (inSecondLig) {
    if (!isSacked && (finalRank <= 2 || wonTrophy || overachieved >= 4)) {
      const lig1StepUps = otherClubs
        .filter((c) => c.leagueId === 'tr-1-lig' && c.reputation <= 71)
        .sort((a, b) => b.reputation - a.reputation);
      const top2Lig = otherClubs
        .filter((c) => isSecondLigId(c.leagueId) && c.reputation >= 61)
        .sort((a, b) => b.reputation - a.reputation);
      candidates = [...lig1StepUps.slice(0, 4), ...top2Lig.slice(0, 2)];
    } else if (!isSacked && finalRank <= targetMinPos + 2) {
      candidates = otherClubs
        .filter(
          (c) =>
            (isSecondLigId(c.leagueId) && c.reputation >= Math.max(55, userClub.reputation - 3)) ||
            (c.leagueId === 'tr-1-lig' && c.reputation <= 67)
        )
        .sort((a, b) => b.reputation - a.reputation);
    } else {
      candidates = otherClubs
        .filter((c) => isSecondLigId(c.leagueId) && c.reputation <= userClub.reputation + 2)
        .sort((a, b) => b.reputation - a.reputation);
    }
  } else if (inFirstLig) {
    if (!isSacked && (finalRank <= 3 || wonTrophy || overachieved >= 4)) {
      const lowerMidSuper = otherClubs
        .filter((c) => c.leagueId === 'tr-super-lig' && c.reputation <= 77)
        .sort((a, b) => b.reputation - a.reputation);
      const upper1Lig = otherClubs
        .filter((c) => c.leagueId === 'tr-1-lig' && c.reputation >= 68)
        .sort((a, b) => b.reputation - a.reputation);
      candidates = [...lowerMidSuper.slice(0, 4), ...upper1Lig.slice(0, 2)];
    } else if (!isSacked && finalRank <= targetMinPos + 2) {
      candidates = otherClubs
        .filter(
          (c) =>
            (c.leagueId === 'tr-1-lig' && c.reputation >= Math.max(64, userClub.reputation - 4)) ||
            (c.leagueId === 'tr-super-lig' && c.reputation <= 74)
        )
        .sort((a, b) => b.reputation - a.reputation);
    } else {
      candidates = otherClubs
        .filter(
          (c) =>
            (c.leagueId === 'tr-1-lig' && c.reputation <= userClub.reputation + 1) ||
            (isSecondLigId(c.leagueId) && c.reputation >= 62)
        )
        .sort((a, b) => b.reputation - a.reputation);
    }
  } else {
    // Süper Lig -> Top Süper Lig or mid-tier European leagues if overachieved
    if (!isSacked && (finalRank <= 4 || wonTrophy || overachieved >= 4)) {
      const superStep = otherClubs
        .filter(
          (c) =>
            c.leagueId === 'tr-super-lig' &&
            c.reputation >= Math.max(73, userClub.reputation - 3)
        )
        .sort((a, b) => b.reputation - a.reputation);
      const euroStep =
        finalRank <= 2 || wonTrophy
          ? otherClubs
              .filter((c) => isEuropeanLeagueId(c.leagueId) && c.reputation >= 74 && c.reputation <= 83)
              .sort((a, b) => b.reputation - a.reputation)
              .slice(0, 3)
          : [];
      candidates = [...superStep.slice(0, 4), ...euroStep];
    } else if (!isSacked && finalRank <= targetMinPos + 2) {
      candidates = otherClubs
        .filter(
          (c) =>
            (c.leagueId === 'tr-super-lig' && c.reputation <= userClub.reputation + 4) ||
            (c.leagueId === 'tr-1-lig' && c.reputation >= 70)
        )
        .sort((a, b) => b.reputation - a.reputation);
    } else {
      candidates = otherClubs
        .filter(
          (c) =>
            (c.leagueId === 'tr-super-lig' && c.reputation <= Math.min(76, userClub.reputation)) ||
            (c.leagueId === 'tr-1-lig' && c.reputation >= 68)
        )
        .sort((a, b) => b.reputation - a.reputation);
    }
  }

  if (candidates.length === 0) {
    candidates = otherClubs
      .filter((c) => c.leagueId === userClub.leagueId)
      .sort((a, b) => b.reputation - a.reputation);
  }

  const shuffled = [...candidates.slice(0, 8)].sort(() => Math.random() - 0.5).slice(0, 3);

  return shuffled.map((c) => {
    const budgetBoost = Math.round((c.transferBudget * 1.15) / 100_000) * 100_000;
    const prestigeLabel =
      c.reputation >= 88
        ? 'Avrupa Devleri Projesi'
        : c.reputation >= 82
        ? 'Şampiyonluk Projesi'
        : isEuropeanLeagueId(c.leagueId)
        ? `${getLeagueName(c.leagueId)} Projesi`
        : c.leagueId === 'tr-super-lig'
        ? 'Süper Lig Projesi'
        : c.leagueId === 'tr-1-lig'
        ? "1. Lig'den Zirveye"
        : c.leagueId === 'tr-2-lig-beyaz'
        ? '2. Lig Beyaz Grup Hedefi'
        : '2. Lig Kırmızı Grup Hedefi';

    const reason = isSacked
      ? `${c.name} yönetimi tecrübenize güvenerek yeni sezonda yeniden yapılanma için size görev teklif ediyor.`
      : wonTrophy
      ? `Kazandığınız kupa zaferi ve ${finalRank}. sıradaki başarınız sonrası ${c.name} yönetimi sizi takımın başına geçirmek istiyor.`
      : overachieved >= 3
      ? `${userClub.name} ile beklentilerin çok üzerinde (${finalRank}. sıra) bitirdiğiniz sezonun ardından ${c.name} kulübü resmi teklif sundu.`
      : `${finalRank}. sıradaki istikrarlı performansınız ${c.name} yönetiminin dikkatini çekti.`;

    return {
      id: `job_${c.id}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      clubId: c.id,
      offeredTransferBudget: Math.max(850_000, budgetBoost),
      seasonObjective: c.seasonObjective,
      prestigeLabel,
      reason,
    };
  });
}

// ============================================================================
// FUTBOLCU EMEKLİ ETME VE GENÇLEŞTİRME
// ============================================================================

export function retirePlayerToYouth(state: CareerState, playerId: string): CareerState {
  const player = state.players[playerId];
  if (!player || player.clubId !== state.userClubId || player.age < 35) return state;

  const regen = createRegenFromPlayer(player);
  const nextPlayers: Record<string, Player> = {
    ...state.players,
    [playerId]: regen,
  };

  const userClub = state.clubs[state.userClubId];
  const clubPlayers = Object.values(nextPlayers).filter((p) => p.clubId === state.userClubId);
  const { startingXIIds, benchIds } = autoSelectLineup(clubPlayers, userClub.tactics.formation);

  const nextClubs: Record<string, Club> = {
    ...state.clubs,
    [state.userClubId]: {
      ...userClub,
      startingXIIds,
      benchIds,
    },
  };

  const newsItem: NewsItem = {
    id: `news_retire_${playerId}_${Date.now()}`,
    week: state.currentWeek,
    season: state.seasonLabel,
    category: 'Transfer',
    title: `${player.name} (${player.age}) emekliye ayrıldı`,
    summary: `Tecrübeli oyuncu ${player.name} aktif futbol kariyerini noktaladı. Yerine ${regen.age} yaşında (${regen.overall} OVL · ${regen.potential} Potansiyel) genç yetenek kadroya eklendi.`,
    clubId: state.userClubId,
    read: false,
  };

  return {
    ...state,
    clubs: nextClubs,
    players: nextPlayers,
    news: [newsItem, ...state.news].slice(0, 60),
    lastSavedAt: new Date().toISOString(),
  };
}

// ============================================================================
// 3-4 MAÇLIK ANTRENMAN PROGRAMI & MEVKİ DEĞİŞİMİ
// ============================================================================

function getEffectiveTrainingAttribute(
  player: Player,
  teamFocus: TeamTrainingFocus
): TrainingFocus {
  if (player.trainingFocus && player.trainingFocus !== 'balanced') {
    return player.trainingFocus;
  }
  if (player.position === 'GK' && (teamFocus === 'goalkeeping' || teamFocus === 'balanced')) {
    return 'goalkeeping';
  }
  switch (teamFocus) {
    case 'attack':
      return player.position === 'FWD' ? 'shooting' : 'dribbling';
    case 'midfield':
      return 'passing';
    case 'defense':
      return 'defending';
    case 'fitness':
      return 'physical';
    case 'goalkeeping':
      return player.position === 'GK' ? 'goalkeeping' : 'physical';
    default:
      if (player.position === 'GK') return 'goalkeeping';
      if (player.position === 'DEF') return 'defending';
      if (player.position === 'MID') return 'passing';
      return 'shooting';
  }
}

export function startTrainingProgram(state: CareerState, durationMatches: 3 | 4): CareerState {
  if (state.currentWeek > state.totalWeeks) return state;

  const teamFocus: TeamTrainingFocus = state.teamTrainingFocus ?? 'balanced';
  const intensity: TrainingIntensity = state.trainingIntensity ?? 'normal';
  const condDelta = intensity === 'light' ? 3 : intensity === 'intense' ? -4 : -1;

  const nextPlayers = { ...state.players };
  let targetPosCount = 0;

  Object.values(nextPlayers).forEach((p) => {
    if (p.clubId !== state.userClubId || p.injuryWeeks > 0) return;
    const nextCond = Math.max(58, Math.min(100, Math.round(p.condition + condDelta)));
    if (p.trainingTargetPosition && p.trainingTargetPosition !== p.position && p.position !== 'GK') {
      targetPosCount++;
    }
    nextPlayers[p.id] = {
      ...p,
      condition: nextCond,
    };
  });

  const report: string[] = [
    `${durationMatches} maçlık antrenman programı başlatıldı. Her maç sonunda oyuncular XP kazanacak ve gelişecek.`,
  ];
  if (targetPosCount > 0) {
    report.push(`${targetPosCount} oyuncu seçilen yeni mevki için uyum çalışmasına başladı.`);
  }

  return {
    ...state,
    players: nextPlayers,
    trainingDurationChoice: durationMatches,
    activeTrainingProgram: {
      teamFocus,
      intensity,
      totalMatches: durationMatches,
      remainingMatches: durationMatches,
      startedAtWeek: state.currentWeek,
    },
    lastTrainingWeek: state.currentWeek,
    lastTrainingReport: report,
    lastSavedAt: new Date().toISOString(),
  };
}

export function processMatchTrainingTick(state: CareerState): CareerState {
  const prog = state.activeTrainingProgram;
  if (!prog || prog.remainingMatches <= 0) return state;

  const intensityMult = prog.intensity === 'light' ? 0.85 : prog.intensity === 'intense' ? 1.3 : 1.05;
  const nextPlayers = { ...state.players };
  const report: string[] = [];
  const nextNews = [...state.news];
  const posStep = Math.ceil(100 / prog.totalMatches);

  Object.values(nextPlayers).forEach((p) => {
    if (p.clubId !== state.userClubId || p.injuryWeeks > 0) return;

    const headroom = Math.max(0, p.potential - p.overall);
    const seasonGains = p.seasonTrainingGains ?? 0;

    let baseXp = 18;
    if (p.age <= 21) baseXp = 38 + Math.min(14, headroom * 1.4);
    else if (p.age <= 25) baseXp = 32 + Math.min(10, headroom * 1.1);
    else if (p.age <= 30) baseXp = 24 + Math.min(6, headroom * 0.8);
    else baseXp = 14;

    const hasPersonalFocus = Boolean(p.trainingFocus && p.trainingFocus !== 'balanced');
    const matchesTeam =
      (prog.teamFocus === 'attack' && p.position === 'FWD') ||
      (prog.teamFocus === 'midfield' && p.position === 'MID') ||
      (prog.teamFocus === 'defense' && p.position === 'DEF') ||
      (prog.teamFocus === 'goalkeeping' && p.position === 'GK');

    const focusBonus = (hasPersonalFocus ? 1.18 : 1.0) * (matchesTeam ? 1.15 : 1.0);
    const gainedXp = Math.round(baseXp * intensityMult * focusBonus);

    let nextXp = (p.trainingXp ?? 0) + gainedXp;
    let nextOvr = p.overall;
    let nextSeasonGains = seasonGains;
    let nextValue = p.marketValue;
    let nextPos: Position = p.position;
    let nextSecondary = p.secondaryPositions ? [...p.secondaryPositions] : undefined;
    let nextTargetPos = p.trainingTargetPosition ?? null;
    let nextTargetProgress = p.trainingPositionProgress ?? 0;
    let nextAttrs = { ...p.attributes };

    const hardOvrCap = Math.min(95, p.potential + 1);
    if (nextXp >= 100 && nextOvr < hardOvrCap && nextSeasonGains < 4) {
      nextXp -= 100;
      nextOvr += 1;
      nextSeasonGains += 1;
      nextValue = calcMarketValue(nextOvr, p.age, p.potential);

      const attrKey = getEffectiveTrainingAttribute(p, prog.teamFocus);
      if (attrKey === 'balanced') {
        nextAttrs.passing = Math.min(99, nextAttrs.passing + 2);
        nextAttrs.stamina = Math.min(99, nextAttrs.stamina + 2);
      } else {
        nextAttrs[attrKey] = Math.min(99, nextAttrs[attrKey] + 2);
        if (attrKey === 'physical') {
          nextAttrs.stamina = Math.min(99, nextAttrs.stamina + 2);
        }
      }

      report.push(`${p.name} +1 OVL kazandı (Yeni Güç: ${nextOvr})`);
    } else if (nextXp >= 100) {
      nextXp = 95;
    }

    // Position conversion progress
    if (nextTargetPos && nextTargetPos !== nextPos && nextPos !== 'GK' && nextTargetPos !== 'GK') {
      nextTargetProgress = Math.min(100, nextTargetProgress + posStep);
      if (nextTargetProgress >= 100) {
        const prevPos = nextPos;
        nextPos = nextTargetPos;
        const secSet = new Set<Position>(nextSecondary ?? []);
        secSet.add(prevPos);
        nextSecondary = Array.from(secSet);
        const targetProfile = makeAttributes(nextPos, nextOvr);
        nextAttrs = {
          pace: Math.round((nextAttrs.pace + targetProfile.pace) / 2),
          shooting: Math.round((nextAttrs.shooting + targetProfile.shooting) / 2),
          passing: Math.round((nextAttrs.passing + targetProfile.passing) / 2),
          dribbling: Math.round((nextAttrs.dribbling + targetProfile.dribbling) / 2),
          defending: Math.round((nextAttrs.defending + targetProfile.defending) / 2),
          physical: Math.round((nextAttrs.physical + targetProfile.physical) / 2),
          stamina: Math.max(nextAttrs.stamina, targetProfile.stamina),
          goalkeeping: nextAttrs.goalkeeping,
        };
        nextTargetPos = null;
        nextTargetProgress = 0;

        const msg = `${p.name} antrenmanlarla ${nextPos} mevkisine geçişini tamamladı! (${prevPos} yedek mevki eklendi)`;
        report.push(msg);
        nextNews.unshift({
          id: `news_pos_${p.id}_${state.currentWeek}`,
          week: state.currentWeek,
          season: state.seasonLabel,
          category: 'Yönetim',
          title: `${p.name} yeni mevkisine adapte oldu (${nextPos})`,
          summary: msg,
          clubId: state.userClubId,
          read: false,
        });
      }
    }

    nextPlayers[p.id] = {
      ...p,
      position: nextPos,
      secondaryPositions: nextSecondary,
      trainingTargetPosition: nextTargetPos,
      trainingPositionProgress: nextTargetProgress,
      trainingXp: nextXp,
      overall: nextOvr,
      seasonTrainingGains: nextSeasonGains,
      marketValue: nextValue,
      attributes: nextAttrs,
    };
  });

  const nextRemaining = Math.max(0, prog.remainingMatches - 1);
  if (nextRemaining === 0) {
    report.unshift(`${prog.totalMatches} maçlık antrenman programı başarıyla tamamlandı!`);
  } else {
    report.unshift(`Antrenman programı ilerliyor (${prog.totalMatches - nextRemaining}/${prog.totalMatches} maç).`);
  }

  return {
    ...state,
    players: nextPlayers,
    activeTrainingProgram:
      nextRemaining === 0
        ? null
        : {
            ...prog,
            remainingMatches: nextRemaining,
          },
    lastTrainingReport: report,
    news: nextNews.slice(0, 60),
    lastSavedAt: new Date().toISOString(),
  };
}

export function runWeeklyTrainingSession(state: CareerState): CareerState {
  return startTrainingProgram(state, state.trainingDurationChoice ?? 3);
}


