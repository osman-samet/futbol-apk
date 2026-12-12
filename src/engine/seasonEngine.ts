import { autoSelectLineup, buildInitialSuperLigData } from '../data/superLig2025_26';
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
  SeasonHistoryEntry,
  TrophyRecord,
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

  const cupFixtures = createSeasonCupFixtures(clubs, 'tr-super-lig', 1);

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

  // If season just ended (week 34) or manager got sacked, generate year-end manager job offers
  let nextTrophies = [...(state.trophies ?? [])];
  let nextJobOffers = state.managerJobOffers ?? [];

  if (week === state.totalWeeks || isSacked) {
    if (week === state.totalWeeks) {
      const champClub = nextClubs[standings[0].clubId];
      nextTrophies = [
        ...nextTrophies,
        {
          seasonLabel: state.seasonLabel,
          competition: 'Süper Lig',
          clubId: champClub.id,
          clubName: champClub.name,
        },
      ];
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
        title: `Diğer Süper Lig kulüplerinden ${nextJobOffers.length} teknik direktörlük teklifi geldi!`,
        summary: `${nextJobOffers
          .map((o) => nextClubs[o.clubId].name)
          .join(', ')} kulüpleri sezon performansınız sonrası sizinle çalışmak istiyor.`,
        clubId: state.userClubId,
        read: false,
      });
    }
  }

  const nextState: CareerState = {
    ...state,
    currentWeek: week + 1,
    clubs: nextClubs,
    players: nextPlayers,
    fixtures: nextFixtures,
    trophies: nextTrophies,
    incomingOffers: [...newOffers, ...activeExistingOffers].slice(0, 8),
    managerJobOffers: nextJobOffers,
    news: [...offerNews, ...aiTransfers.transferNews, ...extraNews, ...state.news].slice(0, 60),
    finances: [...newFinances, ...state.finances].slice(0, 100),
    isSacked,
    lastSavedAt: new Date().toISOString(),
  };

  return autoResolveAiOnlyCupBatches(nextState);
}

function transitionToNextSeason(
  state: CareerState,
  targetClubId: string,
  budgetOverride?: number
): CareerState {
  const standings = computeStandings(state.clubs, state.fixtures);
  const championRow = standings[0];
  const championClub = state.clubs[championRow.clubId];
  const myPos = standings.findIndex((r) => r.clubId === state.userClubId) + 1;
  const myRow = standings[myPos - 1];
  const prevClub = state.clubs[state.userClubId];

  const topScorer = Object.values(state.players).sort((a, b) => b.goals - a.goals)[0];
  const prizeMoney = Math.max(2_000_000, Math.round((19 - myPos) * 1_250_000));

  let outcome: SeasonHistoryEntry['outcome'] = 'Orta Sıra';
  if (state.isSacked) outcome = 'Görevden Alındı';
  else if (myPos === 1) outcome = 'Şampiyon';
  else if (myPos <= 4) outcome = 'Avrupa Kupası';
  else if (myPos <= prevClub.targetMinPosition) outcome = 'Hedef Tamamlandı';
  else if (myPos >= 16) outcome = 'Küme Düştü';

  const historyEntry: SeasonHistoryEntry = {
    seasonLabel: state.seasonLabel,
    clubId: prevClub.id,
    clubName: prevClub.name,
    finalPosition: myPos,
    points: myRow.points,
    championClubName: championClub.name,
    topScorerName: topScorer?.name ?? '-',
    topScorerGoals: topScorer?.goals ?? 0,
    prizeMoney,
    outcome,
  };

  const nextPlayers: Record<string, Player> = {};
  Object.values(state.players).forEach((p) => {
    let nextOvr = p.overall;
    if (p.age <= 23 && p.overall < p.potential) {
      nextOvr = Math.min(p.potential, p.overall + 2);
    } else if (p.age >= 32) {
      nextOvr = Math.max(58, p.overall - 1);
    }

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
    const isPrevUser = c.id === state.userClubId;
    const isNewUser = c.id === targetClubId;
    const bonus = isPrevUser ? prizeMoney : Math.round(3_500_000 + c.reputation * 60_000);
    const clubPs = Object.values(nextPlayers).filter((p) => p.clubId === c.id);
    const { startingXIIds, benchIds } = autoSelectLineup(clubPs, c.tactics.formation);
    const baseTransferBudget = Math.max(c.transferBudget, Math.round(bonus * 0.75 + c.reputation * 90_000));

    nextClubs[c.id] = {
      ...c,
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
  const nextFixtures = generateDoubleRoundRobinFixtures(Object.keys(nextClubs), state.leagueId);

  const cupTrophy = (state.trophies ?? [])
    .slice()
    .reverse()
    .find((t) => t.seasonLabel === state.seasonLabel && t.competition === 'Türkiye Kupası');
  const superCupRunnerUp =
    cupTrophy && cupTrophy.clubId !== championClub.id
      ? cupTrophy.clubId
      : standings[1]?.clubId ?? championClub.id;
  const nextCupFixtures = createSeasonCupFixtures(
    nextClubs,
    state.leagueId,
    state.seasonNumber + 1,
    championClub.id,
    superCupRunnerUp
  );

  const targetClub = nextClubs[targetClubId];
  const switchedClub = targetClubId !== state.userClubId;

  return {
    ...state,
    userClubId: targetClubId,
    seasonLabel: nextSeasonLabel,
    seasonNumber: state.seasonNumber + 1,
    currentWeek: 1,
    clubs: nextClubs,
    players: nextPlayers,
    fixtures: nextFixtures,
    cupFixtures: nextCupFixtures,
    managerJobOffers: [],
    news: [
      {
        id: `news_newseason_${state.seasonNumber + 1}`,
        week: 1,
        season: nextSeasonLabel,
        category: switchedClub ? ('Yönetim' as const) : ('Lig' as const),
        title: switchedClub
          ? `${targetClub.name}, yeni teknik direktörü ${state.managerName} ile sözleşme imzaladı!`
          : `${nextSeasonLabel} Süper Lig Sezonu Başladı!`,
        summary: switchedClub
          ? `Geçen sezonki başarısının ardından ${state.managerName}, yeni sezonda ${targetClub.name} takımının başına geçti.`
          : `Geçen sezonun şampiyonu ${championClub.name} oldu. ${targetClub.name} ${prizeMoney.toLocaleString('tr-TR')} € ödül geliriyle yeni sezona giriyor.`,
        clubId: targetClubId,
        read: false,
      },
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

// ============================================================================
// TÜRKİYE KUPASI & TFF SÜPER KUPA KNOCKOUT ENGINE
// ============================================================================

const CUP_ROUND_LABELS: Record<number, string> = {
  1: 'Türkiye Kupası · Ön Eleme',
  2: 'Türkiye Kupası · Son 16',
  3: 'Türkiye Kupası · Çeyrek Final',
  4: 'Türkiye Kupası · Yarı Final',
  5: 'Türkiye Kupası · Final',
  10: 'TFF Süper Kupa Finali',
};

const CUP_ROUND_WEEK_THRESHOLDS: Record<number, number> = {
  1: 3,  // After Week 3
  2: 7,  // After Week 7
  3: 13, // After Week 13
  10: 17,// After Week 17 (Winter Super Cup)
  4: 22, // After Week 22
  5: 28, // After Week 28
};

export function createSeasonCupFixtures(
  clubs: Record<string, Club>,
  leagueId: string,
  seasonNumber: number,
  superCupHomeId?: string,
  superCupAwayId?: string
): Fixture[] {
  const byRepAsc = Object.values(clubs).sort((a, b) => a.reputation - b.reputation);
  // Bottom 4 play Ön Eleme (2 ties -> 2 winners join top 14 in Son 16)
  const prelimClubs = byRepAsc.slice(0, 4);
  const fixtures: Fixture[] = [];

  for (let i = 0; i < 2; i++) {
    const home = prelimClubs[i];
    const away = prelimClubs[3 - i];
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
  completedRound: number
): Fixture[] {
  if (completedRound >= 5) return [];

  const nextRound = completedRound + 1;
  const roundWinners = completedFixtures.map((f) => getCupFixtureWinnerId(f));

  let entrants: string[] = [];
  if (completedRound === 1) {
    // 2 Ön Eleme winners + top 14 clubs by reputation = 16 clubs
    const byRepAsc = Object.values(clubs).sort((a, b) => a.reputation - b.reputation);
    const direct14 = byRepAsc.slice(4).map((c) => c.id);
    entrants = [...roundWinners, ...direct14];
  } else {
    entrants = [...roundWinners];
  }

  // Shuffle entrants cleanly for cup draw
  for (let i = entrants.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [entrants[i], entrants[j]] = [entrants[j], entrants[i]];
  }

  // Avoid duplicate generation if already created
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

function runCupBatch(state: CareerState, targetRound: number, targetAfterWeek: number, playedUserCupFixture?: Fixture): CareerState {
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
      const sim = simulateFullMatch(f, nextClubs[f.homeClubId], nextClubs[f.awayClubId], nextPlayers);
      resolved = resolveCupTieBreaker(sim, nextClubs);
    }
    completedBatch.push(resolved);
    return resolved;
  });

  // Update player stats (goals, assists, cards, mild fatigue) and user finances/news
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
      const gateIncome = isHome ? (fix.attendance ?? 22000) * 26 : 0;
      const cupBonus = won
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
          label: `Kupa Bilet Geliri (${fix.cupRoundLabel} · ${oppClub.shortName})`,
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
        boardConfidence: Math.max(10, Math.min(100, myClub.boardConfidence + (won ? 5 : -2))),
        fanSatisfaction: Math.max(10, Math.min(100, myClub.fanSatisfaction + (won ? 6 : -3))),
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
          : `${myClub.name}, ${fix.cupRoundLabel} maçında ${oppClub.name} karşısında kupaya veda etti.`,
        clubId: state.userClubId,
        read: false,
      });
    }

    // Trophy awarding for Finals
    if (fix.cupRound === 5 || fix.cupRound === 10) {
      const compName = fix.cupRound === 5 ? ('Türkiye Kupası' as const) : ('TFF Süper Kupa' as const);
      newTrophies.push({
        seasonLabel: state.seasonLabel,
        competition: compName,
        clubId: winnerId,
        clubName: winnerClub.name,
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

  // Draw next round if Turkish Cup 1..4
  let drawnNextFixtures: Fixture[] = [];
  if (targetRound >= 1 && targetRound <= 4) {
    drawnNextFixtures = generateNextTurkishCupRound(
      completedBatch,
      updatedCupFixtures,
      nextClubs,
      state.leagueId,
      state.seasonNumber,
      targetRound
    );
  }

  return {
    ...state,
    clubs: nextClubs,
    players: nextPlayers,
    cupFixtures: [...updatedCupFixtures, ...drawnNextFixtures],
    trophies: newTrophies,
    news: [...newNews, ...state.news].slice(0, 60),
    finances: [...newFinances, ...state.finances].slice(0, 100),
    lastSavedAt: new Date().toISOString(),
  };
}

function autoResolveAiOnlyCupBatches(state: CareerState): CareerState {
  let cur = state;
  for (let guard = 0; guard < 6; guard++) {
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
      // Pause here so the user plays their own cup match in MatchCenter!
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

  const otherClubs = Object.values(clubs).filter((c) => c.id !== userClubId);
  let candidates: Club[];

  if (!isSacked && (finalRank <= 3 || wonTrophy || overachieved >= 4)) {
    // Elite & upper-table clubs pursue successful manager
    candidates = otherClubs
      .filter((c) => c.reputation >= 74)
      .sort((a, b) => b.reputation - a.reputation);
  } else if (!isSacked && finalRank <= targetMinPos + 2) {
    // Comparable or slightly bigger ambitious clubs offer projects
    candidates = otherClubs
      .filter((c) => c.reputation >= Math.max(66, userClub.reputation - 5) && c.reputation <= userClub.reputation + 10)
      .sort((a, b) => b.reputation - a.reputation);
  } else {
    // Struggled or sacked: lower-mid tier clubs offer fresh start
    candidates = otherClubs
      .filter((c) => c.reputation <= 76)
      .sort((a, b) => a.reputation - b.reputation);
  }

  if (candidates.length === 0) {
    candidates = otherClubs.sort((a, b) => b.reputation - a.reputation);
  }

  // Pick up to 3 varied clubs
  const shuffled = [...candidates.slice(0, 6)].sort(() => Math.random() - 0.5).slice(0, 3);

  return shuffled.map((c) => {
    const budgetBoost = Math.round((c.transferBudget * 1.15) / 100_000) * 100_000;
    const prestigeLabel =
      c.reputation >= 84
        ? 'Şampiyonluk Projesi'
        : c.reputation >= 76
        ? 'Avrupa Kupası Hedefi'
        : 'Yeni Yapılanma';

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
      offeredTransferBudget: Math.max(2_500_000, budgetBoost),
      seasonObjective: c.seasonObjective,
      prestigeLabel,
      reason,
    };
  });
}
