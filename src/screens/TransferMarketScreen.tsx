import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  ArrowRightLeft,
  X,
  Check,
  TrendingUp,
  Tag,
  MoveHorizontal,
} from 'lucide-react';
import { ClubCrest } from '../components/ClubCrest';
import { CareerState, Player, Position } from '../types/game';
import { formatMoney, formatPositionTr, getLeagueShortName, positionTextColor } from '../utils/format';
import { evaluateTransferOffer } from '../engine/seasonEngine';

export type TransferTabId = 'market' | 'offers' | 'sell';

interface TransferMarketScreenProps {
  state: CareerState;
  activeTab: TransferTabId;
  onTabChange: (tab: TransferTabId) => void;
  initialTargetPlayer: Player | null;
  onClearInitialTarget: () => void;
  onExecuteTransfer: (
    playerId: string,
    fee: number,
    wage: number,
    isLoan: boolean
  ) => void;
  onSellOwnPlayer: (playerId: string, saleFee: number) => void;
  onToggleTransferList: (playerId: string) => void;
  onToggleLoanList: (playerId: string) => void;
  onAcceptIncomingOffer: (offerId: string) => void;
  onRejectIncomingOffer: (offerId: string) => void;
  onCounterIncomingOffer: (offerId: string) => string | null;
  onRequestOffer: (playerId: string) => string;
  onSelectPlayer: (player: Player) => void;
}

export const TransferMarketScreen: React.FC<TransferMarketScreenProps> = ({
  state,
  activeTab,
  onTabChange,
  initialTargetPlayer,
  onClearInitialTarget,
  onExecuteTransfer,
  onSellOwnPlayer,
  onToggleTransferList,
  onToggleLoanList,
  onAcceptIncomingOffer,
  onRejectIncomingOffer,
  onCounterIncomingOffer,
  onRequestOffer,
  onSelectPlayer,
}) => {
  const userClub = state.clubs[state.userClubId];
  const [search, setSearch] = useState('');
  const [pos, setPos] = useState<'ALL' | Position>('ALL');
  const [leagueFilter, setLeagueFilter] = useState<string>('ALL');
  const [minOvr, setMinOvr] = useState(55);
  const [maxAge, setMaxAge] = useState(39);
  const [maxValMillions, setMaxValMillions] = useState(150);
  const [statusFilter, setStatusFilter] = useState<'all' | 'listed' | 'loan' | 'free'>('all');

  const [bidPlayer, setBidPlayer] = useState<Player | null>(initialTargetPlayer);
  const [isLoanBid, setIsLoanBid] = useState(false);
  const [offerFee, setOfferFee] = useState<number>(initialTargetPlayer?.marketValue ?? 2_000_000);
  const [offerWage, setOfferWage] = useState<number>(initialTargetPlayer?.wage ?? 20_000);
  const [negotiationMsg, setNegotiationMsg] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  useEffect(() => {
    if (initialTargetPlayer) {
      onTabChange('market');
      setBidPlayer(initialTargetPlayer);
      setIsLoanBid(false);
      setOfferFee(initialTargetPlayer.clubId === null ? 0 : initialTargetPlayer.marketValue);
      setOfferWage(initialTargetPlayer.wage);
      setNegotiationMsg(null);
    }
  }, [initialTargetPlayer, onTabChange]);

  const openBidModal = (p: Player, loan = false) => {
    setBidPlayer(p);
    setIsLoanBid(loan);
    setOfferFee(p.clubId === null ? 0 : loan ? Math.round(p.marketValue * 0.15) : p.marketValue);
    setOfferWage(p.wage);
    setNegotiationMsg(null);
  };

  const marketPlayers = useMemo(() => {
    return Object.values(state.players)
      .filter((p) => {
        if (p.clubId === userClub.id) return false;
        if (leagueFilter !== 'ALL') {
          const pClub = p.clubId ? state.clubs[p.clubId] : null;
          if (!pClub) return false;
          if (leagueFilter === 'tr-2-lig-all') {
            if (pClub.leagueId !== 'tr-2-lig-beyaz' && pClub.leagueId !== 'tr-2-lig-kirmizi') {
              return false;
            }
          } else if (leagueFilter === 'euro-all') {
            if (
              pClub.leagueId !== 'en-premier-league' &&
              pClub.leagueId !== 'es-la-liga' &&
              pClub.leagueId !== 'it-serie-a' &&
              pClub.leagueId !== 'de-bundesliga' &&
              pClub.leagueId !== 'fr-ligue-1'
            ) {
              return false;
            }
          } else if (pClub.leagueId !== leagueFilter) {
            return false;
          }
        }
        if (pos !== 'ALL' && p.position !== pos) return false;
        if (p.overall < minOvr) return false;
        if (p.age > maxAge) return false;
        if (p.marketValue > maxValMillions * 1_000_000) return false;
        if (statusFilter === 'listed' && !p.isTransferListed) return false;
        if (statusFilter === 'loan' && !p.isLoanListed) return false;
        if (statusFilter === 'free' && p.clubId !== null) return false;
        if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
        return true;
      })
      .sort((a, b) => b.overall - a.overall)
      .slice(0, 200);
  }, [state.players, state.clubs, userClub.id, leagueFilter, pos, minOvr, maxAge, maxValMillions, statusFilter, search]);

  const ownPlayers = useMemo(() => {
    return Object.values(state.players)
      .filter((p) => p.clubId === userClub.id)
      .sort((a, b) => b.overall - a.overall);
  }, [state.players, userClub.id]);

  const incomingOffers = useMemo(() => {
    return (state.incomingOffers ?? []).filter((o) => {
      const p = state.players[o.playerId];
      return p && p.clubId === userClub.id && state.clubs[o.buyingClubId];
    });
  }, [state.incomingOffers, state.players, state.clubs, userClub.id]);

  const leagueTransferNews = useMemo(() => {
    return state.news
      .filter((n) => n.category === 'Transfer')
      .slice(0, 6);
  }, [state.news]);

  const handleSubmitOffer = () => {
    if (!bidPlayer) return;
    const sellingClub = bidPlayer.clubId ? state.clubs[bidPlayer.clubId] : null;
    const res = evaluateTransferOffer(bidPlayer, userClub, sellingClub, offerFee, offerWage, isLoanBid);
    setNegotiationMsg(res.reason);
    if (res.accepted) {
      onExecuteTransfer(bidPlayer.id, bidPlayer.clubId ? offerFee : 0, offerWage, isLoanBid);
      setFeedbackBanner(res.reason);
      setTimeout(() => {
        setBidPlayer(null);
        onClearInitialTarget();
      }, 900);
    } else if (res.counterFee) {
      setOfferFee(res.counterFee);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Transfer Pazarı</h1>
          <p className="text-xs text-slate-400 mt-1">
            Transfer Bütçesi:{' '}
            <span className="font-mono-num font-bold text-emerald-400">
              {formatMoney(userClub.transferBudget)}
            </span>
            {' · '}Haftalık Maaş Bütçesi:{' '}
            <span className="font-mono-num text-white">{formatMoney(userClub.wageBudget)}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0F172A] border border-white/10 rounded-xl self-start">
          <button
            onClick={() => onTabChange('market')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
              activeTab === 'market' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Oyuncu Al & Kirala
          </button>
          <button
            onClick={() => onTabChange('offers')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'offers' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <span>Gelen Teklifler</span>
            <span
              className={`font-mono-num font-bold ${
                incomingOffers.length > 0 ? 'text-amber-300' : 'text-slate-500'
              }`}
            >
              ({incomingOffers.length})
            </span>
          </button>
          <button
            onClick={() => onTabChange('sell')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
              activeTab === 'sell' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Satış & Liste ({ownPlayers.length})
          </button>
        </div>
      </div>

      {feedbackBanner && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-[#0F172A] border border-emerald-500/30 px-4 py-3 text-xs text-emerald-300">
          <span>{feedbackBanner}</span>
          <button
            onClick={() => setFeedbackBanner(null)}
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {activeTab === 'market' && (
        <>
          {/* Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-[#0F172A] border border-white/10 rounded-xl p-4">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Futbolcu adı ara..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#080d1a] border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <select
              value={leagueFilter}
              onChange={(e) => setLeagueFilter(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#080d1a] border border-white/10 text-xs text-white"
            >
              <option value="ALL">Tüm Ligler (170 Kulüp)</option>
              <option value="tr-super-lig">Süper Lig (18)</option>
              <option value="tr-1-lig">TFF 1. Lig (20)</option>
              <option value="tr-2-lig-all">TFF 2. Lig (Beyaz &amp; Kırmızı)</option>
              <option value="tr-2-lig-beyaz">2. Lig Beyaz Grup (18)</option>
              <option value="tr-2-lig-kirmizi">2. Lig Kırmızı Grup (18)</option>
              <option value="euro-all">Tüm Avrupa Ligleri (96)</option>
              <option value="en-premier-league">Premier League (20)</option>
              <option value="es-la-liga">LaLiga (20)</option>
              <option value="it-serie-a">Serie A (20)</option>
              <option value="de-bundesliga">Bundesliga (18)</option>
              <option value="fr-ligue-1">Ligue 1 (18)</option>
            </select>

            <select
              value={pos}
              onChange={(e) => setPos(e.target.value as 'ALL' | Position)}
              className="px-3 py-2 rounded-lg bg-[#080d1a] border border-white/10 text-xs text-white"
            >
              <option value="ALL">Tüm Mevkiler</option>
              <option value="GK">Kaleci (KL)</option>
              <option value="DEF">Defans (DEF)</option>
              <option value="MID">Orta Saha (ORT)</option>
              <option value="FWD">Forvet (FOR)</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="px-3 py-2 rounded-lg bg-[#080d1a] border border-white/10 text-xs text-white"
            >
              <option value="all">Tüm Oyuncular</option>
              <option value="listed">Transfer Listesi</option>
              <option value="loan">Kiralık Listesi</option>
              <option value="free">Serbest Oyuncular</option>
            </select>

            <div className="sm:col-span-2 lg:col-span-2">
              <label className="block text-[10px] text-slate-400 mb-0.5">Min Güç: {minOvr}</label>
              <input
                type="range"
                min={55}
                max={86}
                value={minOvr}
                onChange={(e) => setMinOvr(Number(e.target.value))}
                className="w-full accent-emerald-500"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-2">
              <label className="block text-[10px] text-slate-400 mb-0.5">
                Max Yaş: {maxAge} · Max €{maxValMillions}M
              </label>
              <div className="flex gap-2">
                <input
                  type="range"
                  min={19}
                  max={39}
                  value={maxAge}
                  onChange={(e) => setMaxAge(Number(e.target.value))}
                  className="w-1/2 accent-emerald-500"
                />
                <input
                  type="range"
                  min={1}
                  max={150}
                  value={maxValMillions}
                  onChange={(e) => setMaxValMillions(Number(e.target.value))}
                  className="w-1/2 accent-sky-500"
                />
              </div>
            </div>
          </div>

          {/* Horizontal Scrollable Market Table */}
          <div className="rounded-2xl bg-[#0F172A] border border-white/10 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-white/10 bg-[#0B1222] flex items-center justify-between gap-2 text-[11px] text-slate-400">
              <span className="flex items-center gap-1.5">
                <MoveHorizontal className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Yaş, hız, şut, pas, savunma ve sözleşme detayları için tabloyu yana kaydırın.</span>
              </span>
              <span className="font-mono-num text-slate-500 shrink-0">{marketPlayers.length} oyuncu</span>
            </div>

            <div className="overflow-x-auto touch-auto">
              <table className="w-full min-w-[1080px] text-xs">
                <thead>
                  <tr className="text-slate-400 border-b border-white/10 bg-[#0B1222]">
                    <th className="py-3 px-4 text-left font-medium min-w-[230px]">
                      Mevki · Oyuncu (Güç)
                    </th>
                    <th className="py-3 px-3 text-left font-medium">Kulüp</th>
                    <th className="py-3 px-3 text-center font-medium">Yaş</th>
                    <th className="py-3 px-3 text-center font-medium">GÜÇ / POT</th>
                    <th className="py-3 px-2.5 text-center font-medium">HIZ</th>
                    <th className="py-3 px-2.5 text-center font-medium">ŞUT</th>
                    <th className="py-3 px-2.5 text-center font-medium">PAS</th>
                    <th className="py-3 px-2.5 text-center font-medium">DRİ</th>
                    <th className="py-3 px-2.5 text-center font-medium">SAV</th>
                    <th className="py-3 px-2.5 text-center font-medium">FİZ</th>
                    <th className="py-3 px-3 text-center font-medium">Sözleşme</th>
                    <th className="py-3 px-3 text-right font-medium">Piyasa Değeri</th>
                    <th className="py-3 px-3 text-right font-medium">Maaş</th>
                    <th className="py-3 px-4 text-right font-medium">Teklif</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {marketPlayers.map((p) => {
                    const c = p.clubId ? state.clubs[p.clubId] : null;
                    return (
                      <tr key={p.id} className="hover:bg-white/[0.03]">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            <span className={`font-bold w-8 shrink-0 ${positionTextColor(p.position)}`}>
                              {formatPositionTr(p.position)}
                            </span>
                            <button
                              onClick={() => onSelectPlayer(p)}
                              className="text-left hover:text-emerald-400 cursor-pointer min-w-0"
                            >
                              <div className="flex items-center gap-2 font-semibold text-white">
                                <span>{p.name}</span>
                                <span className="font-mono-num text-[11px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400">
                                  {p.overall}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {p.nationality} · {p.age} yaş
                              </div>
                            </button>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-slate-300 whitespace-nowrap">
                          {c ? (
                            <div>
                              <div className="text-slate-200">{c.name}</div>
                              <div className="text-[10px] text-slate-500">{getLeagueShortName(c.leagueId)}</div>
                            </div>
                          ) : (
                            <span className="text-emerald-400 font-medium">Serbest</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center font-mono-num font-semibold text-white">
                          {p.age}
                        </td>
                        <td className="py-3 px-3 text-center font-mono-num whitespace-nowrap">
                          <span className="font-bold text-emerald-400">{p.overall}</span>
                          <span className="text-slate-500"> / {p.potential}</span>
                        </td>
                        <td className="py-3 px-2.5 text-center font-mono-num text-slate-300">
                          {p.attributes.pace}
                        </td>
                        <td className="py-3 px-2.5 text-center font-mono-num text-slate-300">
                          {p.attributes.shooting}
                        </td>
                        <td className="py-3 px-2.5 text-center font-mono-num text-slate-300">
                          {p.attributes.passing}
                        </td>
                        <td className="py-3 px-2.5 text-center font-mono-num text-slate-300">
                          {p.attributes.dribbling}
                        </td>
                        <td className="py-3 px-2.5 text-center font-mono-num text-slate-300">
                          {p.attributes.defending}
                        </td>
                        <td className="py-3 px-2.5 text-center font-mono-num text-slate-300">
                          {p.attributes.physical}
                        </td>
                        <td className="py-3 px-3 text-center font-mono-num text-slate-400 whitespace-nowrap">
                          {p.clubId ? `${p.contractYears} yıl` : 'Serbest'}
                        </td>
                        <td className="py-3 px-3 text-right font-mono-num text-white whitespace-nowrap">
                          {p.clubId ? formatMoney(p.marketValue) : 'Bedelsiz'}
                        </td>
                        <td className="py-3 px-3 text-right font-mono-num text-slate-400 whitespace-nowrap">
                          {formatMoney(p.wage)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex gap-1.5">
                            <button
                              onClick={() => openBidModal(p, false)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-medium cursor-pointer"
                            >
                              {p.clubId ? 'Satın Al' : 'İmza Attır'}
                            </button>
                            {p.clubId && (
                              <button
                                onClick={() => openBidModal(p, true)}
                                className="px-2.5 py-1.5 rounded-lg bg-[#162033] hover:bg-slate-800 border border-white/10 text-slate-200 text-[11px] font-medium cursor-pointer"
                              >
                                Kirala
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {marketPlayers.length === 0 && (
                    <tr>
                      <td colSpan={14} className="py-8 text-center text-slate-400">
                        Filtrelere uygun futbolcu bulunamadı.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {activeTab === 'offers' && (
        <div className="space-y-3">
          {incomingOffers.length === 0 ? (
            <div className="rounded-2xl bg-[#0F172A] border border-white/10 p-8 text-center space-y-2">
              <div className="text-sm font-semibold text-white">Henüz Gelen Transfer Teklifi Yok</div>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                "Satış & Liste" sekmesinden oyuncularınızı transfer listesine ekleyip "Teklif Al" butonuna basabilir veya haftalar ilerledikçe diğer kulüplerin tekliflerini bekleyebilirsiniz.
              </p>
            </div>
          ) : (
            incomingOffers.map((offer) => {
              const player = state.players[offer.playerId];
              const buyer = state.clubs[offer.buyingClubId];
              if (!player || !buyer) return null;
              const diffPct = Math.round(((offer.offeredFee - player.marketValue) / player.marketValue) * 100);

              return (
                <div
                  key={offer.id}
                  className="rounded-2xl bg-[#0F172A] border border-white/10 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <ClubCrest club={buyer} size={42} />
                    <div className="min-w-0">
                      <div className="text-xs text-slate-400">
                        {buyer.name} · {offer.week}. Hafta Teklifi
                      </div>
                      <button
                        onClick={() => onSelectPlayer(player)}
                        className="font-display text-xl font-bold text-white hover:text-emerald-400 text-left cursor-pointer truncate block"
                      >
                        {player.name} ({formatPositionTr(player.position)} · {player.age} yaş · GÜÇ {player.overall})
                      </button>
                      <div className="text-xs text-slate-400 mt-0.5">
                        Piyasa Değeri:{' '}
                        <span className="font-mono-num text-slate-200">{formatMoney(player.marketValue)}</span>
                        {' · '}Teklif:{' '}
                        <span className="font-mono-num font-bold text-emerald-400">
                          {formatMoney(offer.offeredFee)}
                        </span>{' '}
                        <span className={diffPct >= 0 ? 'text-emerald-400' : 'text-amber-300'}>
                          ({diffPct >= 0 ? `+${diffPct}%` : `${diffPct}%`})
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      onClick={() => {
                        onAcceptIncomingOffer(offer.id);
                        setFeedbackBanner(
                          `${player.name}, ${formatMoney(offer.offeredFee)} karşılığında ${buyer.name} kulübüne satıldı.`
                        );
                      }}
                      disabled={ownPlayers.length <= 15}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Kabul Et</span>
                    </button>
                    <button
                      onClick={() => {
                        const msg = onCounterIncomingOffer(offer.id);
                        if (msg) setFeedbackBanner(msg);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#162033] hover:bg-slate-800 border border-white/10 text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>+%15 Pazarlık</span>
                    </button>
                    <button
                      onClick={() => {
                        onRejectIncomingOffer(offer.id);
                        setFeedbackBanner(`${buyer.name} kulübünün ${player.name} teklifi reddedildi.`);
                      }}
                      className="px-3 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/30 text-rose-300 text-xs font-medium cursor-pointer"
                    >
                      Reddet
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {activeTab === 'sell' && (
        <div className="rounded-2xl bg-[#0F172A] border border-white/10 overflow-hidden">
          <div className="px-4 py-3 border-b border-white/10 bg-[#0B1222] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="text-xs text-slate-300 flex items-center gap-1.5">
              <MoveHorizontal className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Oyuncularınızı transfer listesine çıkarın, kulüplerden teklif alın veya doğrudan satın.</span>
            </div>
            <div className="text-[11px] text-slate-400 shrink-0">Minimum kadro: 15 oyuncu</div>
          </div>
          <div className="overflow-x-auto touch-auto">
            <table className="w-full min-w-[900px] text-xs">
              <thead>
                <tr className="text-slate-400 border-b border-white/10 bg-[#0B1222]">
                  <th className="py-3 px-4 text-left font-medium min-w-[220px]">
                    Mevki · Oyuncu (Güç)
                  </th>
                  <th className="py-3 px-3 text-center font-medium">Yaş</th>
                  <th className="py-3 px-3 text-center font-medium">GÜÇ / POT</th>
                  <th className="py-3 px-3 text-center font-medium">Sözleşme</th>
                  <th className="py-3 px-3 text-right font-medium">Piyasa Değeri</th>
                  <th className="py-3 px-3 text-right font-medium">Maaş</th>
                  <th className="py-3 px-3 text-center font-medium">Durum</th>
                  <th className="py-3 px-4 text-right font-medium">Satış İşlemleri</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {ownPlayers.map((p) => {
                  const quickOffer = Math.round((p.marketValue * 0.9) / 50_000) * 50_000;
                  return (
                    <tr key={p.id} className="hover:bg-white/[0.03]">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <span className={`font-bold w-8 shrink-0 ${positionTextColor(p.position)}`}>
                            {formatPositionTr(p.position)}
                          </span>
                          <button
                            onClick={() => onSelectPlayer(p)}
                            className="flex items-center gap-2 font-semibold text-white hover:text-emerald-400 text-left cursor-pointer"
                          >
                            <span>{p.name}</span>
                            <span className="font-mono-num text-[11px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400">
                              {p.overall}
                            </span>
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center font-mono-num text-slate-300">{p.age}</td>
                      <td className="py-3 px-3 text-center font-mono-num whitespace-nowrap">
                        <span className="font-bold text-white">{p.overall}</span>
                        <span className="text-slate-500"> / {p.potential}</span>
                      </td>
                      <td className="py-3 px-3 text-center font-mono-num text-slate-400 whitespace-nowrap">
                        {p.contractYears} yıl
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num text-slate-200 whitespace-nowrap">
                        {formatMoney(p.marketValue)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num text-slate-400 whitespace-nowrap">
                        {formatMoney(p.wage)}
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <div className="inline-flex gap-1">
                          <button
                            onClick={() => onToggleTransferList(p.id)}
                            className={`px-2 py-1 rounded text-[11px] font-medium cursor-pointer border ${
                              p.isTransferListed
                                ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                                : 'bg-[#080d1a] border-white/10 text-slate-400 hover:text-white'
                            }`}
                          >
                            Satılık
                          </button>
                          <button
                            onClick={() => onToggleLoanList(p.id)}
                            className={`px-2 py-1 rounded text-[11px] font-medium cursor-pointer border ${
                              p.isLoanListed
                                ? 'bg-sky-500/20 border-sky-500/40 text-sky-300'
                                : 'bg-[#080d1a] border-white/10 text-slate-400 hover:text-white'
                            }`}
                          >
                            Kiralık
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex gap-1.5">
                          <button
                            onClick={() => {
                              const msg = onRequestOffer(p.id);
                              setFeedbackBanner(msg);
                              if (!msg.includes('gelmedi')) onTabChange('offers');
                            }}
                            disabled={ownPlayers.length <= 15}
                            className="px-2.5 py-1.5 rounded-lg bg-[#162033] hover:bg-slate-800 disabled:opacity-40 border border-white/10 text-emerald-300 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Tag className="w-3 h-3" />
                            <span>Teklif Al</span>
                          </button>
                          <button
                            onClick={() => {
                              onSellOwnPlayer(p.id, quickOffer);
                              setFeedbackBanner(
                                `${p.name} ${formatMoney(quickOffer)} bedelle doğrudan satıldı.`
                              );
                            }}
                            disabled={ownPlayers.length <= 15}
                            className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white text-[11px] font-medium cursor-pointer"
                          >
                            Hızlı Sat ({formatMoney(quickOffer)})
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* League Transfer Feed (Shows AI-to-AI transfers & market activity) */}
      {leagueTransferNews.length > 0 && (
        <div className="rounded-2xl bg-[#0F172A] border border-white/10 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-white">Son Transfer Hareketleri</h2>
            <span className="text-[11px] text-slate-400">Türkiye &amp; Avrupa ligleri (170 kulüp)</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {leagueTransferNews.map((item) => (
              <div
                key={item.id}
                className="rounded-xl bg-[#080d1a] border border-white/5 p-3 space-y-1"
              >
                <div className="text-[11px] text-emerald-400 font-medium">{item.week}. Hafta</div>
                <div className="text-xs font-semibold text-white">{item.title}</div>
                <div className="text-[11px] text-slate-400">{item.summary}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Negotiation Modal */}
      {bidPlayer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => {
            setBidPlayer(null);
            onClearInitialTarget();
          }}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-[#0F172A] border border-white/10 p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="text-xs text-emerald-400 font-semibold">
                  {isLoanBid
                    ? 'Kiralama Teklifi'
                    : bidPlayer.clubId
                    ? 'Bonservis Pazarlığı'
                    : 'Serbest Oyuncu Sözleşmesi'}
                </div>
                <h3 className="font-display text-2xl font-bold text-white mt-0.5">{bidPlayer.name}</h3>
                <div className="text-xs text-slate-400">
                  {bidPlayer.clubId ? state.clubs[bidPlayer.clubId]?.name : 'Serbest'} · {bidPlayer.age} yaş · GÜÇ{' '}
                  {bidPlayer.overall} · Değer {formatMoney(bidPlayer.marketValue)}
                </div>
              </div>
              <button
                onClick={() => {
                  setBidPlayer(null);
                  onClearInitialTarget();
                }}
                className="p-2 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {bidPlayer.clubId && (
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-300">{isLoanBid ? 'Kiralama Bedeli' : 'Bonservis Teklifi'}</span>
                  <span className="font-mono-num font-bold text-emerald-400">{formatMoney(offerFee)}</span>
                </div>
                <input
                  type="range"
                  min={isLoanBid ? 0 : Math.round(bidPlayer.marketValue * 0.5)}
                  max={isLoanBid ? Math.round(bidPlayer.marketValue * 0.4) : Math.round(bidPlayer.marketValue * 1.6)}
                  step={50_000}
                  value={offerFee}
                  onChange={(e) => setOfferFee(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </div>
            )}

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-300">Teklif Edilen Haftalık Maaş</span>
                <span className="font-mono-num font-bold text-white">{formatMoney(offerWage)}</span>
              </div>
              <input
                type="range"
                min={Math.round(bidPlayer.wage * 0.7)}
                max={Math.round(bidPlayer.wage * 1.6)}
                step={500}
                value={offerWage}
                onChange={(e) => setOfferWage(Number(e.target.value))}
                className="w-full accent-sky-500"
              />
            </div>

            {negotiationMsg && (
              <div className="p-3 rounded-xl bg-[#162033] border border-white/10 text-xs text-slate-200">
                {negotiationMsg}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
              <button
                onClick={() => {
                  setBidPlayer(null);
                  onClearInitialTarget();
                }}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-medium cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                onClick={handleSubmitOffer}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                <span>Teklifi Gönder</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
