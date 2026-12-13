import React, { useEffect, useMemo, useState } from 'react';
import {
  Home,
  Users,
  Shield,
  Calendar,
  Trophy,
  Play,
  ArrowRightLeft,
  Wallet,
  Newspaper,
  BarChart3,
  Menu,
  X,
  LogOut,
  WifiOff,
  RotateCcw,
  Dumbbell,
} from 'lucide-react';
import { ClubCrest } from './components/ClubCrest';
import { FootballLogo } from './components/FootballLogo';
import { PlayerProfileModal } from './components/PlayerProfileModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { getLeagueShortName } from './utils/format';
import { autoSelectLineup } from './data/superLig2025_26';
import {
  acceptManagerJobOffer,
  advanceCupMatch,
  advanceMatchweek,
  computeStandings,
  createNewCareer,
  createSeasonCupFixtures,
  generateOfferForOwnPlayer,
  getDueCupMatchForUser,
  getLeagueTotalWeeks,
  negotiateIncomingOffer,
  retirePlayerToYouth,
  startTrainingProgram,
  startNextSeason,
} from './engine/seasonEngine';
import { ClubSelectScreen } from './screens/ClubSelectScreen';
import { FinancesScreen } from './screens/FinancesScreen';
import { FixturesScreen } from './screens/FixturesScreen';
import { HomeScreen } from './screens/HomeScreen';
import { MatchCenterScreen } from './screens/MatchCenterScreen';
import { NewsScreen } from './screens/NewsScreen';
import { SquadScreen } from './screens/SquadScreen';
import { StandingsScreen } from './screens/StandingsScreen';
import { StatsScreen } from './screens/StatsScreen';
import { TacticsScreen } from './screens/TacticsScreen';
import { TrainingScreen } from './screens/TrainingScreen';
import { TransferMarketScreen } from './screens/TransferMarketScreen';
import {
  clearActiveCareer,
  clearAllSaveData,
  deleteSaveSlot,
  getSaveSlots,
  getSaveSlotsAsync,
  loadActiveCareer,
  loadActiveCareerAsync,
  saveActiveCareer,
  SaveSlotSummary,
  saveToSlot,
} from './services/storage';
import {
  CareerState,
  Fixture,
  Player,
  Position,
  ScreenId,
  Tactics,
  TeamTrainingFocus,
  TrainingFocus,
  TrainingIntensity,
  TrophyRecord,
} from './types/game';

interface NavItem {
  id: ScreenId;
  label: string;
  icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Ana Ekran', icon: Home },
  { id: 'squad', label: 'Kadro', icon: Users },
  { id: 'tactics', label: 'Taktikler', icon: Shield },
  { id: 'training', label: 'Antrenman', icon: Dumbbell },
  { id: 'match-center', label: 'Maç Merkezi', icon: Play },
  { id: 'standings', label: 'Puan Durumu', icon: Trophy },
  { id: 'fixtures', label: 'Fikstür', icon: Calendar },
  { id: 'transfers', label: 'Transfer', icon: ArrowRightLeft },
  { id: 'finances', label: 'Finans & Yönetim', icon: Wallet },
  { id: 'news', label: 'Haberler', icon: Newspaper },
  { id: 'stats', label: 'İstatistikler', icon: BarChart3 },
];

function normalizeLoadedCareer(loaded: CareerState): CareerState {
  let cur = loaded;
  if (!cur.cupFixtures || cur.cupFixtures.length === 0) {
    cur = {
      ...cur,
      cupFixtures: createSeasonCupFixtures(cur.clubs, cur.leagueId, cur.seasonNumber, cur.userClubId),
    };
  }
  const actualUserLeague = cur.clubs[cur.userClubId]?.leagueId;
  if (actualUserLeague && actualUserLeague !== cur.leagueId) {
    cur = {
      ...cur,
      leagueId: actualUserLeague,
      totalWeeks: getLeagueTotalWeeks(actualUserLeague),
    };
  }
  return cur;
}

export default function App() {
  const [career, setCareer] = useState<CareerState | null>(() => {
    const loaded = loadActiveCareer();
    return loaded ? normalizeLoadedCareer(loaded) : null;
  });
  const [screen, setScreen] = useState<ScreenId>(() => (loadActiveCareer() ? 'home' : 'club-select'));
  const [isHydrating, setIsHydrating] = useState<boolean>(() => typeof indexedDB !== 'undefined' && !loadActiveCareer());
  const [saveSlots, setSaveSlots] = useState<SaveSlotSummary[]>(() => getSaveSlots());
  const [profilePlayer, setProfilePlayer] = useState<Player | null>(null);
  const [transferTarget, setTransferTarget] = useState<Player | null>(null);
  const [transferTab, setTransferTab] = useState<'market' | 'offers' | 'sell'>('market');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [celebratedTrophy, setCelebratedTrophy] = useState<TrophyRecord | null>(null);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    let active = true;
    Promise.all([loadActiveCareerAsync(), getSaveSlotsAsync()])
      .then(([loadedCareer, loadedSlots]) => {
        if (!active) return;
        if (loadedCareer) {
          setCareer(normalizeLoadedCareer(loadedCareer));
          setScreen((prev) => (prev === 'club-select' ? 'home' : prev));
        }
        if (loadedSlots.length > 0) {
          setSaveSlots(loadedSlots);
        }
      })
      .finally(() => {
        if (active) setIsHydrating(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Auto-save asynchronously via IndexedDB so UI transitions never block
  useEffect(() => {
    if (!career) return;
    saveActiveCareer(career);
  }, [career]);

  const standings = useMemo(() => {
    if (!career) return [];
    return computeStandings(career.clubs, career.fixtures, career.leagueId);
  }, [career]);

  const handleStartCareer = (clubId: string, managerName: string) => {
    const fresh = createNewCareer(clubId, managerName);
    setCareer(fresh);
    saveActiveCareer(fresh);
    setScreen('home');
  };

  const handleLoadSaveSlot = (slot: SaveSlotSummary) => {
    const norm = normalizeLoadedCareer(slot.state);
    setCareer(norm);
    saveActiveCareer(norm);
    setScreen('home');
  };

  const handleDeleteSaveSlot = (slotId: string) => {
    setSaveSlots((prev) => deleteSaveSlot(slotId, prev));
  };

  const handleLeaveToClubSelect = () => {
    clearActiveCareer();
    setCareer(null);
    setScreen('club-select');
    setMobileMenuOpen(false);
    setResetModalOpen(false);
  };

  const handleRestartCurrentClub = () => {
    if (!career) return;
    const fresh = createNewCareer(career.userClubId, career.managerName);
    setCareer(fresh);
    saveActiveCareer(fresh);
    setScreen('home');
    setMobileMenuOpen(false);
    setResetModalOpen(false);
  };

  const handleClearAllSaves = () => {
    setSaveSlots(clearAllSaveData());
    setCareer(null);
    setScreen('club-select');
    setMobileMenuOpen(false);
    setResetModalOpen(false);
  };

  if (isHydrating) {
    return (
      <div className="min-h-screen bg-[#080d1a] text-slate-200 flex flex-col items-center justify-center gap-3">
        <FootballLogo size={48} />
        <div className="text-xs text-slate-400">Kariyer yükleniyor...</div>
      </div>
    );
  }

  if (!career || screen === 'club-select') {
    return (
      <ClubSelectScreen
        saveSlots={saveSlots}
        onStartCareer={handleStartCareer}
        onLoadSaveSlot={handleLoadSaveSlot}
        onDeleteSaveSlot={handleDeleteSaveSlot}
        onClearAllSaves={handleClearAllSaves}
      />
    );
  }

  const userClub = career.clubs[career.userClubId];
  const unreadNewsCount = career.news.filter((n) => !n.read).length;
  const incomingOfferCount = (career.incomingOffers ?? []).filter(
    (o) => career.players[o.playerId]?.clubId === career.userClubId
  ).length;
  const dueCupMatch = getDueCupMatchForUser(career);
  const clubTrophyCount = (career.trophies ?? []).filter((t) => t.clubId === career.userClubId).length;
  const careerTrophyCount = (career.trophies ?? []).filter(
    (t) => t.wonByUser || (t.wonByUser === undefined && t.clubId === career.userClubId)
  ).length;

  const updateLineup = (startingXIIds: string[], benchIds: string[]) => {
    setCareer((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        clubs: {
          ...prev.clubs,
          [prev.userClubId]: {
            ...prev.clubs[prev.userClubId],
            startingXIIds,
            benchIds,
          },
        },
      };
    });
  };

  const updateTactics = (tactics: Tactics) => {
    setCareer((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        clubs: {
          ...prev.clubs,
          [prev.userClubId]: {
            ...prev.clubs[prev.userClubId],
            tactics,
          },
        },
      };
    });
  };

  const handleCompleteWeek = (playedUserFixture: Fixture) => {
    const prevTrophiesLen = (career.trophies ?? []).length;
    const nextState =
      playedUserFixture.competition && playedUserFixture.competition !== 'league'
        ? advanceCupMatch(career, playedUserFixture)
        : advanceMatchweek(career, playedUserFixture);

    const newTrophies = (nextState.trophies ?? []).slice(prevTrophiesLen);
    const userWonTrophy = newTrophies.find((t) => t.clubId === nextState.userClubId);
    if (userWonTrophy) {
      setCelebratedTrophy(userWonTrophy);
    }

    setCareer(nextState);
    setScreen('home');
  };

  const handleStartNextSeason = () => {
    setCareer((prev) => {
      if (!prev) return prev;
      return startNextSeason(prev);
    });
  };

  const handleAcceptManagerOffer = (offerId: string) => {
    setCareer((prev) => {
      if (!prev) return prev;
      return acceptManagerJobOffer(prev, offerId);
    });
    setScreen('home');
  };

  const handleExecuteTransfer = (
    playerId: string,
    fee: number,
    wage: number,
    isLoan: boolean
  ) => {
    setCareer((prev) => {
      if (!prev) return prev;
      const p = prev.players[playerId];
      if (!p) return prev;
      const buyer = prev.clubs[prev.userClubId];
      const sellerId = p.clubId;
      const seller = sellerId ? prev.clubs[sellerId] : null;

      const nextClubs = { ...prev.clubs };
      nextClubs[buyer.id] = {
        ...buyer,
        transferBudget: Math.max(0, buyer.transferBudget - fee),
        balance: buyer.balance - fee,
        benchIds: [...buyer.benchIds, playerId].slice(0, 9),
      };

      if (seller) {
        const nextSellerXI = seller.startingXIIds.filter((id) => id !== playerId);
        const nextSellerBench = seller.benchIds.filter((id) => id !== playerId);
        nextClubs[seller.id] = {
          ...seller,
          transferBudget: seller.transferBudget + fee,
          balance: seller.balance + fee,
          startingXIIds: nextSellerXI,
          benchIds: nextSellerBench,
        };
      }

      const nextPlayers = {
        ...prev.players,
        [playerId]: {
          ...p,
          clubId: buyer.id,
          wage,
          isTransferListed: false,
          isLoanListed: false,
          onLoanFromClubId: isLoan ? sellerId : null,
          loanWeeksRemaining: isLoan ? prev.totalWeeks - prev.currentWeek + 1 : 0,
          contractYears: isLoan ? p.contractYears : 3,
          morale: Math.min(95, p.morale + 10),
        },
      };

      if (seller) {
        const sellerRoster = Object.values(nextPlayers).filter((pl) => pl.clubId === seller.id);
        const auto = autoSelectLineup(sellerRoster, seller.tactics.formation);
        nextClubs[seller.id] = {
          ...nextClubs[seller.id],
          startingXIIds: auto.startingXIIds,
          benchIds: auto.benchIds,
        };
      }

      const newsEntry = {
        id: `news_tr_${Date.now()}`,
        week: prev.currentWeek,
        season: prev.seasonLabel,
        category: 'Transfer' as const,
        title: `${buyer.name}, ${p.name} transferini tamamladı!`,
        summary: isLoan
          ? `${p.name}, sezon sonuna kadar kiralık olarak ${buyer.name} kadrosuna katıldı.`
          : `${buyer.name}, ${p.name} için ${fee.toLocaleString('tr-TR')} € bonservis bedeliyle anlaşmaya vardı.`,
        clubId: buyer.id,
        read: false,
      };

      const finEntry =
        fee > 0
          ? [
              {
                id: `fin_tr_buy_${Date.now()}`,
                week: prev.currentWeek,
                season: prev.seasonLabel,
                label: `Transfer Harcaması: ${p.name}`,
                amount: -fee,
                category: 'Transfer' as const,
              },
            ]
          : [];

      return {
        ...prev,
        clubs: nextClubs,
        players: nextPlayers,
        news: [newsEntry, ...prev.news].slice(0, 60),
        finances: [...finEntry, ...prev.finances].slice(0, 100),
      };
    });
  };

  const handleSellOwnPlayer = (playerId: string, saleFee: number) => {
    setCareer((prev) => {
      if (!prev) return prev;
      const p = prev.players[playerId];
      if (!p || p.clubId !== prev.userClubId) return prev;

      const buyer = prev.clubs[prev.userClubId];
      const nextXI = buyer.startingXIIds.filter((id) => id !== playerId);
      const nextBench = buyer.benchIds.filter((id) => id !== playerId);

      const nextPlayers = {
        ...prev.players,
        [playerId]: {
          ...p,
          clubId: null,
          isTransferListed: true,
        },
      };

      const roster = Object.values(nextPlayers).filter((pl) => pl.clubId === buyer.id);
      const fixedLineup =
        nextXI.length < 11 ? autoSelectLineup(roster, buyer.tactics.formation) : { startingXIIds: nextXI, benchIds: nextBench };

      return {
        ...prev,
        clubs: {
          ...prev.clubs,
          [buyer.id]: {
            ...buyer,
            transferBudget: buyer.transferBudget + saleFee,
            balance: buyer.balance + saleFee,
            startingXIIds: fixedLineup.startingXIIds,
            benchIds: fixedLineup.benchIds,
          },
        },
        players: nextPlayers,
        incomingOffers: (prev.incomingOffers ?? []).filter((o) => o.playerId !== playerId),
        news: [
          {
            id: `news_sell_${Date.now()}`,
            week: prev.currentWeek,
            season: prev.seasonLabel,
            category: 'Transfer' as const,
            title: `${p.name} takımdan ayrıldı (${saleFee.toLocaleString('tr-TR')} €)`,
            summary: `${buyer.name}, ${p.name} satışından önemli bir bonservis geliri elde etti.`,
            clubId: buyer.id,
            read: false,
          },
          ...prev.news,
        ].slice(0, 60),
        finances: [
          {
            id: `fin_sell_${Date.now()}`,
            week: prev.currentWeek,
            season: prev.seasonLabel,
            label: `Oyuncu Satışı: ${p.name}`,
            amount: saleFee,
            category: 'Transfer' as const,
          },
          ...prev.finances,
        ].slice(0, 100),
      };
    });
  };

  const handleAcceptIncomingOffer = (offerId: string) => {
    setCareer((prev) => {
      if (!prev) return prev;
      const offer = (prev.incomingOffers ?? []).find((o) => o.id === offerId);
      if (!offer) return prev;

      const player = prev.players[offer.playerId];
      const seller = prev.clubs[prev.userClubId];
      const buyer = prev.clubs[offer.buyingClubId];
      if (!player || player.clubId !== seller.id || !buyer) return prev;

      const nextSellerXI = seller.startingXIIds.filter((id) => id !== player.id);
      const nextSellerBench = seller.benchIds.filter((id) => id !== player.id);

      const nextPlayers = {
        ...prev.players,
        [player.id]: {
          ...player,
          clubId: buyer.id,
          isTransferListed: false,
          isLoanListed: false,
          onLoanFromClubId: null,
          loanWeeksRemaining: 0,
        },
      };

      const sellerRoster = Object.values(nextPlayers).filter((pl) => pl.clubId === seller.id);
      const fixedSellerLineup =
        nextSellerXI.length < 11
          ? autoSelectLineup(sellerRoster, seller.tactics.formation)
          : { startingXIIds: nextSellerXI, benchIds: nextSellerBench };

      const buyerRoster = Object.values(nextPlayers).filter((pl) => pl.clubId === buyer.id);
      const buyerLineup = autoSelectLineup(buyerRoster, buyer.tactics.formation);

      return {
        ...prev,
        clubs: {
          ...prev.clubs,
          [seller.id]: {
            ...seller,
            transferBudget: seller.transferBudget + offer.offeredFee,
            balance: seller.balance + offer.offeredFee,
            startingXIIds: fixedSellerLineup.startingXIIds,
            benchIds: fixedSellerLineup.benchIds,
          },
          [buyer.id]: {
            ...buyer,
            transferBudget: Math.max(0, buyer.transferBudget - offer.offeredFee),
            balance: buyer.balance - offer.offeredFee,
            startingXIIds: buyerLineup.startingXIIds,
            benchIds: buyerLineup.benchIds,
          },
        },
        players: nextPlayers,
        incomingOffers: (prev.incomingOffers ?? []).filter((o) => o.playerId !== player.id),
        news: [
          {
            id: `news_accept_${Date.now()}`,
            week: prev.currentWeek,
            season: prev.seasonLabel,
            category: 'Transfer' as const,
            title: `${player.name}, ${buyer.name} kulübüne transfer oldu`,
            summary: `${seller.name}, ${player.name} satışı karşılığında ${offer.offeredFee.toLocaleString('tr-TR')} € bonservis geliri elde etti.`,
            clubId: seller.id,
            read: false,
          },
          ...prev.news,
        ].slice(0, 60),
        finances: [
          {
            id: `fin_offer_sell_${Date.now()}`,
            week: prev.currentWeek,
            season: prev.seasonLabel,
            label: `Oyuncu Satışı: ${player.name} → ${buyer.shortName}`,
            amount: offer.offeredFee,
            category: 'Transfer' as const,
          },
          ...prev.finances,
        ].slice(0, 100),
      };
    });
  };

  const handleRejectIncomingOffer = (offerId: string) => {
    setCareer((prev) =>
      prev
        ? {
            ...prev,
            incomingOffers: (prev.incomingOffers ?? []).filter((o) => o.id !== offerId),
          }
        : prev
    );
  };

  const handleCounterIncomingOffer = (offerId: string): string | null => {
    const offer = (career.incomingOffers ?? []).find((o) => o.id === offerId);
    if (!offer) return null;
    const player = career.players[offer.playerId];
    const buyer = career.clubs[offer.buyingClubId];
    if (!player || !buyer) return null;

    const result = negotiateIncomingOffer(offer, player, buyer);
    setCareer((prev) => {
      if (!prev) return prev;
      if (result.accepted && result.revisedFee) {
        return {
          ...prev,
          incomingOffers: (prev.incomingOffers ?? []).map((o) =>
            o.id === offerId ? { ...o, offeredFee: result.revisedFee! } : o
          ),
        };
      }
      return {
        ...prev,
        incomingOffers: (prev.incomingOffers ?? []).filter((o) => o.id !== offerId),
      };
    });
    return result.message;
  };

  const handleRequestOffer = (playerId: string): string => {
    const p = career.players[playerId];
    if (!p || p.clubId !== career.userClubId) return 'Oyuncu kadronuzda bulunamadı.';
    const offer = generateOfferForOwnPlayer(career, playerId);
    if (!offer) {
      return 'Kadro derinliği sınırında olduğunuz için (en az 15 oyuncu gerekli) veya uygun teklif bulunamadığı için yeni teklif gelmedi.';
    }
    const buyer = career.clubs[offer.buyingClubId];
    setCareer((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        players: {
          ...prev.players,
          [playerId]: { ...prev.players[playerId], isTransferListed: true },
        },
        incomingOffers: [offer, ...(prev.incomingOffers ?? [])].slice(0, 8),
      };
    });
    return `${buyer.name}, ${p.name} için ${offer.offeredFee.toLocaleString('tr-TR')} € resmi teklif gönderdi!`;
  };

  const handleToggleTransferList = (playerId: string) => {
    setCareer((prev) => {
      if (!prev || !prev.players[playerId]) return prev;
      const updated = {
        ...prev.players[playerId],
        isTransferListed: !prev.players[playerId].isTransferListed,
      };
      if (profilePlayer?.id === playerId) setProfilePlayer(updated);
      return {
        ...prev,
        players: { ...prev.players, [playerId]: updated },
      };
    });
  };

  const handleToggleLoanList = (playerId: string) => {
    setCareer((prev) => {
      if (!prev || !prev.players[playerId]) return prev;
      const updated = {
        ...prev.players[playerId],
        isLoanListed: !prev.players[playerId].isLoanListed,
      };
      if (profilePlayer?.id === playerId) setProfilePlayer(updated);
      return {
        ...prev,
        players: { ...prev.players, [playerId]: updated },
      };
    });
  };

  const handleRenewContract = (
    playerId: string,
    newWage: number,
    extraYears: number
  ): { ok: boolean; msg: string } => {
    if (!career.players[playerId]) return { ok: false, msg: 'Oyuncu bulunamadı.' };
    const p = career.players[playerId];
    if (newWage < p.wage * 0.92) {
      return {
        ok: false,
        msg: `${p.name}, maaşında ciddi bir kesintiyi kabul etmiyor. Teklifi yükseltin.`,
      };
    }
    const updated: Player = {
      ...p,
      wage: newWage,
      contractYears: Math.min(5, p.contractYears + extraYears),
      morale: Math.min(99, p.morale + 8),
    };
    setCareer((prev) =>
      prev
        ? {
            ...prev,
            players: { ...prev.players, [playerId]: updated },
          }
        : prev
    );
    setProfilePlayer(updated);
    return {
      ok: true,
      msg: `${p.name} yeni sözleşmeyi (${updated.contractYears} yıl) imzaladı!`,
    };
  };

  const handleAdjustBudget = (transferDelta: number) => {
    setCareer((prev) => {
      if (!prev) return prev;
      const c = prev.clubs[prev.userClubId];
      if (transferDelta > 0 && c.balance < transferDelta) return prev;
      if (transferDelta < 0 && c.transferBudget < Math.abs(transferDelta)) return prev;
      return {
        ...prev,
        clubs: {
          ...prev.clubs,
          [c.id]: {
            ...c,
            balance: c.balance - transferDelta,
            transferBudget: c.transferBudget + transferDelta,
          },
        },
      };
    });
  };

  const handleUpdateTrainingSettings = (
    focus: TeamTrainingFocus,
    intensity: TrainingIntensity
  ) => {
    setCareer((prev) =>
      prev
        ? {
            ...prev,
            teamTrainingFocus: focus,
            trainingIntensity: intensity,
          }
        : prev
    );
  };

  const handleUpdatePlayerTrainingFocus = (playerId: string, focus: TrainingFocus) => {
    setCareer((prev) => {
      if (!prev || !prev.players[playerId]) return prev;
      return {
        ...prev,
        players: {
          ...prev.players,
          [playerId]: {
            ...prev.players[playerId],
            trainingFocus: focus,
          },
        },
      };
    });
  };

  const handleUpdatePlayerTrainingPosition = (playerId: string, targetPosition: Position | null) => {
    setCareer((prev) => {
      if (!prev || !prev.players[playerId]) return prev;
      const player = prev.players[playerId];
      if (player.position === 'GK' || targetPosition === 'GK') return prev;
      const cleanTarget = targetPosition && targetPosition !== player.position ? targetPosition : null;
      return {
        ...prev,
        players: {
          ...prev.players,
          [playerId]: {
            ...player,
            trainingTargetPosition: cleanTarget,
            trainingPositionProgress: cleanTarget === player.trainingTargetPosition ? (player.trainingPositionProgress ?? 0) : 0,
          },
        },
      };
    });
  };

  const handleStartTrainingProgram = (durationMatches: 3 | 4) => {
    setCareer((prev) => (prev ? startTrainingProgram(prev, durationMatches) : prev));
  };

  const handleRetirePlayer = (playerId: string) => {
    setCareer((prev) => {
      if (!prev) return prev;
      const updated = retirePlayerToYouth(prev, playerId);
      if (updated.players[playerId]) {
        setProfilePlayer(updated.players[playerId]);
      }
      return updated;
    });
  };

  const handleMarkAllNewsRead = () => {
    setCareer((prev) =>
      prev
        ? {
            ...prev,
            news: prev.news.map((n) => ({ ...n, read: true })),
          }
        : prev
    );
  };

  const navigate = (next: ScreenId) => {
    setScreen(next);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#080d1a] text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-white/10 bg-[#0B1222] sticky top-0 h-screen">
        <div className="p-5 border-b border-white/10 flex items-center gap-3">
          <ClubCrest club={userClub} size={40} />
          <div className="min-w-0">
            <div className="font-display text-lg font-bold text-white truncate">{userClub.name}</div>
            <div className="text-[11px] text-slate-400 truncate">
              {getLeagueShortName(career.leagueId)} · {career.seasonLabel} · {Math.min(career.currentWeek, career.totalWeeks)}. Hafta
            </div>
            <div className="text-[10px] text-amber-300 font-semibold truncate mt-0.5">
              Takım: {clubTrophyCount} Kupa · Kariyer: {careerTrophyCount}
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = screen === item.id;
            return (
              <button
                key={item.id}
                onClick={() => navigate(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'news' && unreadNewsCount > 0 && (
                  <span className="font-mono-num text-[11px] font-bold text-emerald-300">
                    {unreadNewsCount}
                  </span>
                )}
                {item.id === 'transfers' && incomingOfferCount > 0 && (
                  <span className="font-mono-num text-[11px] font-bold text-amber-300">
                    {incomingOfferCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-1.5">
          <PWAInstallButton />
          <button
            onClick={() => setResetModalOpen(true)}
            className="w-full flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs text-amber-300 hover:bg-amber-500/10 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Başa Dön & Sıfırla</span>
          </button>
          <button
            onClick={handleLeaveToClubSelect}
            className="w-full flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Kulüp Seçimine Dön</span>
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 pb-safe-nav lg:pb-6">
        {/* Clean 3-Zone Top Bar */}
        <header className="sticky top-0 z-30 h-14 bg-[#080d1a]/95 backdrop-blur-md border-b border-white/10 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <FootballLogo size={28} className="shrink-0" />
            <span className="font-display text-sm sm:text-lg font-extrabold tracking-tight text-white truncate">
              FUTBOL MENAJERİ 2026
            </span>
          </div>

          <div className="hidden md:flex items-center gap-5 text-xs text-slate-300">
            <button onClick={() => navigate('squad')} className="hover:text-white whitespace-nowrap cursor-pointer">
              Kadro
            </button>
            <button onClick={() => navigate('tactics')} className="hover:text-white whitespace-nowrap cursor-pointer">
              Taktikler
            </button>
            <button onClick={() => navigate('standings')} className="hover:text-white whitespace-nowrap cursor-pointer">
              Puan Durumu
            </button>
            <button onClick={() => navigate('transfers')} className="hover:text-white whitespace-nowrap cursor-pointer">
              Transfer
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {!isOnline && (
              <span className="inline-flex items-center gap-1 text-[11px] text-amber-300 mr-1">
                <WifiOff className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Çevrimdışı</span>
              </span>
            )}
            <button
              onClick={() => navigate('match-center')}
              className={`px-2.5 sm:px-3.5 py-1.5 rounded-lg text-white text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 max-w-[138px] sm:max-w-none truncate cursor-pointer ${
                dueCupMatch
                  ? dueCupMatch.competition === 'champions_league'
                    ? 'bg-sky-600 hover:bg-sky-500'
                    : 'bg-amber-600 hover:bg-amber-500'
                  : 'bg-emerald-600 hover:bg-emerald-500'
              }`}
            >
              {dueCupMatch
                ? dueCupMatch.cupRoundLabel || 'Kupa Maçı'
                : career.currentWeek <= career.totalWeeks
                ? `${career.currentWeek}. Hafta Maçı`
                : 'Sezon Sonu'}
            </button>
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Menüyü aç"
              className="lg:hidden min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-[#0F172A] border border-white/10 text-white cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Active Screen Viewport */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
          {screen === 'home' && (
            <HomeScreen
              state={career}
              standings={standings}
              onNavigate={navigate}
              onOpenIncomingOffers={() => {
                setTransferTab('offers');
                navigate('transfers');
              }}
              onStartNextSeason={handleStartNextSeason}
              onAcceptManagerOffer={handleAcceptManagerOffer}
              onSelectPlayer={setProfilePlayer}
            />
          )}
          {screen === 'squad' && (
            <SquadScreen
              state={career}
              onUpdateLineup={updateLineup}
              onSelectPlayer={setProfilePlayer}
            />
          )}
          {screen === 'tactics' && (
            <TacticsScreen
              state={career}
              onUpdateTactics={updateTactics}
            />
          )}
          {screen === 'training' && (
            <TrainingScreen
              state={career}
              onUpdateTrainingSettings={handleUpdateTrainingSettings}
              onUpdatePlayerFocus={handleUpdatePlayerTrainingFocus}
              onUpdatePlayerTargetPosition={handleUpdatePlayerTrainingPosition}
              onStartTrainingProgram={handleStartTrainingProgram}
              onSelectPlayer={setProfilePlayer}
            />
          )}
          {screen === 'fixtures' && <FixturesScreen state={career} />}
          {screen === 'standings' && <StandingsScreen state={career} standings={standings} />}
          {screen === 'match-center' && (
            <MatchCenterScreen
              state={career}
              onCompleteWeek={handleCompleteWeek}
              onNavigate={navigate}
            />
          )}
          {screen === 'transfers' && (
            <TransferMarketScreen
              state={career}
              activeTab={transferTab}
              onTabChange={setTransferTab}
              initialTargetPlayer={transferTarget}
              onClearInitialTarget={() => setTransferTarget(null)}
              onExecuteTransfer={handleExecuteTransfer}
              onSellOwnPlayer={handleSellOwnPlayer}
              onToggleTransferList={handleToggleTransferList}
              onToggleLoanList={handleToggleLoanList}
              onAcceptIncomingOffer={handleAcceptIncomingOffer}
              onRejectIncomingOffer={handleRejectIncomingOffer}
              onCounterIncomingOffer={handleCounterIncomingOffer}
              onRequestOffer={handleRequestOffer}
              onSelectPlayer={setProfilePlayer}
            />
          )}
          {screen === 'finances' && (
            <FinancesScreen
              state={career}
              onAdjustBudget={handleAdjustBudget}
              onSaveToSlot={(slotId) => setSaveSlots((prev) => saveToSlot(slotId, career, prev))}
            />
          )}
          {screen === 'news' && (
            <NewsScreen state={career} onMarkAllRead={handleMarkAllNewsRead} />
          )}
          {screen === 'stats' && (
            <StatsScreen state={career} onSelectPlayer={setProfilePlayer} />
          )}
        </main>
      </div>

      {/* Mobile Bottom Thumb Bar (safe-area aware so it never collides with Android bar) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 min-h-[60px] bottom-nav-safe bg-[#0B1222]/95 backdrop-blur-md border-t border-white/10 grid grid-cols-5">
        {[
          { id: 'home' as ScreenId, label: 'Ana', icon: Home },
          { id: 'squad' as ScreenId, label: 'Kadro', icon: Users },
          { id: 'tactics' as ScreenId, label: 'Taktik', icon: Shield },
          { id: 'match-center' as ScreenId, label: 'Maç', icon: Play },
          { id: 'transfers' as ScreenId, label: 'Transfer', icon: ArrowRightLeft },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = screen === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => navigate(tab.id)}
              className={`flex flex-col items-center justify-center gap-1 py-1.5 cursor-pointer ${
                active ? 'text-emerald-400' : 'text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium leading-none">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Mobile Drawer for Remaining Screens */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-72 bg-[#0B1222] h-full border-l border-white/10 p-4 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <ClubCrest club={userClub} size={30} />
                <span className="font-display text-lg font-bold text-white">{userClub.name}</span>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 py-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = screen === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => navigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium cursor-pointer ${
                      active ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="pt-3 border-t border-white/10 space-y-1.5">
              <PWAInstallButton />
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  setResetModalOpen(true);
                }}
                className="w-full flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs text-amber-300 hover:bg-amber-500/10 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Başa Dön & Sıfırla</span>
              </button>
              <button
                onClick={handleLeaveToClubSelect}
                className="w-full flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs text-rose-300 hover:bg-rose-500/10 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Kulüp Seçimine Dön</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset / Başa Dön Modal */}
      {resetModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setResetModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#0F172A] border border-white/15 p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-2xl font-bold text-white">Başa Dön & Sıfırla</h3>
                <p className="text-xs text-slate-400 mt-1">
                  Kariyerinizi sıfırlama şeklini seçin.
                </p>
              </div>
              <button
                onClick={() => setResetModalOpen(false)}
                className="p-2 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5">
              <button
                onClick={handleRestartCurrentClub}
                className="w-full p-3.5 rounded-xl bg-[#162033] hover:bg-slate-800 border border-white/10 text-left cursor-pointer"
              >
                <div className="text-sm font-semibold text-white">
                  {userClub.name} ile 1. Haftadan Sıfırla
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  Aynı takımla yeni sezon fikstürü ve başlangıç kadrosuyla sıfırdan başlar.
                </div>
              </button>

              <button
                onClick={handleLeaveToClubSelect}
                className="w-full p-3.5 rounded-xl bg-[#162033] hover:bg-slate-800 border border-white/10 text-left cursor-pointer"
              >
                <div className="text-sm font-semibold text-emerald-400">
                  Kulüp Seçimine Başa Dön
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  Mevcut aktif oturumu kapatır, kayıtlı slotlar korunur ve yeni kulüp seçersiniz.
                </div>
              </button>

              <button
                onClick={handleClearAllSaves}
                className="w-full p-3.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-left cursor-pointer"
              >
                <div className="text-sm font-semibold text-rose-300">
                  Tüm Kayıtları Sil & Sıfırla
                </div>
                <div className="text-xs text-rose-200/75 mt-0.5">
                  Aktif kariyeri ve tüm kayıtlı slotları kalıcı olarak temizleyip başa döner.
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Trophy Won Celebration Modal */}
      {celebratedTrophy && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => setCelebratedTrophy(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#0F172A] border border-amber-500/45 p-6 text-center space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center mx-auto">
              <Trophy className="w-9 h-9 text-amber-400" />
            </div>
            <div className="text-xs font-semibold text-amber-300 tracking-wide">
              TEBRİKLER · ŞAMPİYONLUK KUPASI
            </div>
            <h2 className="font-display text-3xl font-extrabold text-white">
              {celebratedTrophy.competition} Şampiyonu!
            </h2>
            <div className="flex items-center justify-center gap-3 py-2">
              <ClubCrest club={userClub} size={44} />
              <div className="text-left">
                <div className="font-bold text-white">{celebratedTrophy.clubName}</div>
                <div className="text-xs text-slate-400">{celebratedTrophy.seasonLabel} Sezonu</div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs pt-2">
              <div className="p-3 rounded-xl bg-[#162033] border border-white/10">
                <div className="text-slate-400">Kariyer Kupalarım</div>
                <div className="font-mono-num text-lg font-bold text-amber-400 mt-0.5">
                  {careerTrophyCount} Kupa
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#162033] border border-white/10">
                <div className="text-slate-400">{userClub.shortName} Müzesi</div>
                <div className="font-mono-num text-lg font-bold text-emerald-400 mt-0.5">
                  {clubTrophyCount} Kupa
                </div>
              </div>
            </div>
            <button
              onClick={() => setCelebratedTrophy(null)}
              className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer transition-colors"
            >
              Kupayı Müzeye Ekle ve Devam Et
            </button>
          </div>
        </div>
      )}

      {/* Player Profile Modal (Screen #9) */}
      {profilePlayer && (
        <PlayerProfileModal
          player={profilePlayer}
          club={profilePlayer.clubId ? career.clubs[profilePlayer.clubId] : null}
          isUserPlayer={profilePlayer.clubId === career.userClubId}
          userClub={userClub}
          onClose={() => setProfilePlayer(null)}
          onToggleTransferList={handleToggleTransferList}
          onToggleLoanList={handleToggleLoanList}
          onRenewContract={handleRenewContract}
          onRetirePlayer={handleRetirePlayer}
          onOpenTransferModal={(p) => {
            setTransferTarget(p);
            setScreen('transfers');
          }}
        />
      )}
    </div>
  );
}
