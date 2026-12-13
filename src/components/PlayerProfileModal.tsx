import React, { useState } from 'react';
import { X, ShieldAlert, ArrowRightLeft, RefreshCw, Tag } from 'lucide-react';
import { Club, Player } from '../types/game';
import { formatMoney, formatPositionTr, getPlayerAvgRating, positionTextColor } from '../utils/format';
import { ClubCrest } from './ClubCrest';

interface PlayerProfileModalProps {
  player: Player;
  club: Club | null;
  isUserPlayer: boolean;
  userClub: Club;
  onClose: () => void;
  onToggleTransferList?: (playerId: string) => void;
  onToggleLoanList?: (playerId: string) => void;
  onRenewContract?: (playerId: string, newWage: number, extraYears: number) => { ok: boolean; msg: string };
  onRetirePlayer?: (playerId: string) => void;
  onOpenTransferModal?: (player: Player) => void;
}

const ATTR_LABELS: { key: keyof Player['attributes']; label: string }[] = [
  { key: 'pace', label: 'Hız' },
  { key: 'shooting', label: 'Şut' },
  { key: 'passing', label: 'Pas' },
  { key: 'dribbling', label: 'Dribling' },
  { key: 'defending', label: 'Savunma' },
  { key: 'physical', label: 'Fizik' },
  { key: 'stamina', label: 'Dayanıklılık' },
  { key: 'goalkeeping', label: 'Kalecilik' },
];

export const PlayerProfileModal: React.FC<PlayerProfileModalProps> = ({
  player,
  club,
  isUserPlayer,
  onClose,
  onToggleTransferList,
  onToggleLoanList,
  onRenewContract,
  onRetirePlayer,
  onOpenTransferModal,
}) => {
  const [renewOpen, setRenewOpen] = useState(false);
  const [confirmRetire, setConfirmRetire] = useState(false);
  const [newWage, setNewWage] = useState(Math.round(player.wage * 1.12));
  const [extraYears, setExtraYears] = useState(2);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleRenew = () => {
    if (!onRenewContract) return;
    const res = onRenewContract(player.id, newWage, extraYears);
    setFeedback(res.msg);
    if (res.ok) setRenewOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-[#0F172A] border border-white/10 shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex items-start justify-between gap-4 p-6 border-b border-white/10 bg-[#0B1222]">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-16 h-16 rounded-xl bg-[#162033] border border-white/10 flex flex-col items-center justify-center shrink-0">
              <span className="font-mono-num text-xl font-bold text-white leading-none">{player.overall}</span>
              <span className={`text-[11px] font-bold mt-1 ${positionTextColor(player.position)}`}>
                {formatPositionTr(player.position)}
                {player.secondaryPositions && player.secondaryPositions.length > 0
                  ? `/${player.secondaryPositions.map(formatPositionTr).join('/')}`
                  : ''}
              </span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span>Forma #{player.shirtNumber}</span>
                <span aria-hidden="true">·</span>
                <span>{player.nationality}</span>
                <span aria-hidden="true">·</span>
                <span>{player.age} yaş</span>
              </div>
              <h2 className="font-display text-2xl font-bold text-white tracking-tight truncate mt-0.5">
                {player.name}
              </h2>
              <div className="flex items-center gap-2 mt-1 text-xs text-slate-300">
                {club ? (
                  <>
                    <ClubCrest club={club} size={18} />
                    <span>{club.name}</span>
                  </>
                ) : (
                  <span>Serbest Oyuncu</span>
                )}
                {player.isAcademyProspect && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-400">Altyapı Oyuncusu</span>
                  </>
                )}
                {player.isRegen && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-sky-400">
                      Gençleşen Yetenek{player.retiredLegendFrom ? ` (${player.retiredLegendFrom} yerine)` : ''}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Profili kapat"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* Status warnings */}
          {(player.injuryWeeks > 0 || player.suspendedMatches > 0) && (
            <div className="flex items-center gap-3 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-200 text-sm">
              <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0" />
              <span>
                {player.injuryWeeks > 0 && `Sakatlık: ${player.injuryWeeks} hafta sahalardan uzak. `}
                {player.suspendedMatches > 0 && `Cezalı: ${player.suspendedMatches} maç forma giyemez.`}
              </span>
            </div>
          )}

          {/* Key Financials & Contract */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-[#162033] border border-white/5">
              <div className="text-xs text-slate-400">Piyasa Değeri</div>
              <div className="font-mono-num text-base font-bold text-white mt-1">
                {formatMoney(player.marketValue)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#162033] border border-white/5">
              <div className="text-xs text-slate-400">Haftalık Maaş</div>
              <div className="font-mono-num text-base font-bold text-white mt-1">
                {formatMoney(player.wage)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#162033] border border-white/5">
              <div className="text-xs text-slate-400">Sözleşme</div>
              <div className="font-mono-num text-base font-bold text-white mt-1">
                {player.contractYears} yıl
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#162033] border border-white/5">
              <div className="text-xs text-slate-400">Potansiyel</div>
              <div className="font-mono-num text-base font-bold text-emerald-400 mt-1">
                {player.potential}
              </div>
            </div>
          </div>

          {/* Condition, Morale & Season Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-3 p-4 rounded-xl bg-[#162033] border border-white/5">
              <div className="text-xs font-semibold text-slate-300">Durum ve Moral</div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">Kondisyon</span>
                  <span className="font-mono-num text-slate-200">%{Math.round(player.condition)}</span>
                </div>
                <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      player.condition >= 75 ? 'bg-emerald-500' : player.condition >= 55 ? 'bg-amber-500' : 'bg-rose-500'
                    }`}
                    style={{ width: `${Math.min(100, player.condition)}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">Moral</span>
                  <span className="font-mono-num text-slate-200">%{Math.round(player.morale)}</span>
                </div>
                <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-sky-500"
                    style={{ width: `${Math.min(100, player.morale)}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#162033] border border-white/5">
              <div className="text-xs font-semibold text-slate-300 mb-3">Sezon Performansı</div>
              <div className="grid grid-cols-4 gap-2 text-center">
                <div>
                  <div className="font-mono-num text-lg font-bold text-white">{player.appearances}</div>
                  <div className="text-[11px] text-slate-400">Maç</div>
                </div>
                <div>
                  <div className="font-mono-num text-lg font-bold text-emerald-400">{player.goals}</div>
                  <div className="text-[11px] text-slate-400">Gol</div>
                </div>
                <div>
                  <div className="font-mono-num text-lg font-bold text-sky-400">{player.assists}</div>
                  <div className="text-[11px] text-slate-400">Asist</div>
                </div>
                <div>
                  <div className="font-mono-num text-lg font-bold text-amber-400">
                    {getPlayerAvgRating(player.ratingSum, player.ratingCount)}
                  </div>
                  <div className="text-[11px] text-slate-400">Puan</div>
                </div>
              </div>
            </div>
          </div>

          {/* 8 Attributes */}
          <div className="p-4 rounded-xl bg-[#162033] border border-white/5">
            <div className="text-xs font-semibold text-slate-300 mb-3">Oyuncu Yetenekleri</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {ATTR_LABELS.map(({ key, label }) => {
                const val = player.attributes[key];
                const barColor =
                  val >= 80 ? 'bg-emerald-500' : val >= 70 ? 'bg-sky-500' : val >= 60 ? 'bg-amber-500' : 'bg-slate-600';
                return (
                  <div key={key} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-400">{label}</span>
                      <span className="font-mono-num font-semibold text-white">{val}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div className={`h-full rounded-full ${barColor}`} style={{ width: `${val}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {feedback && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-200 text-sm">
              {feedback}
            </div>
          )}

          {/* Contract Renewal Panel */}
          {isUserPlayer && renewOpen && (
            <div className="p-4 rounded-xl bg-[#0B1222] border border-emerald-500/30 space-y-4">
              <div className="text-sm font-semibold text-white">Sözleşme Yenileme Teklifi</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Haftalık Maaş ({formatMoney(newWage)})
                  </label>
                  <input
                    type="range"
                    min={Math.round(player.wage * 0.85)}
                    max={Math.round(player.wage * 1.8)}
                    step={1000}
                    value={newWage}
                    onChange={(e) => setNewWage(Number(e.target.value))}
                    className="w-full accent-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Ek Sözleşme Süresi</label>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4].map((yr) => (
                      <button
                        key={yr}
                        onClick={() => setExtraYears(yr)}
                        className={`flex-1 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                          extraYears === yr
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[#162033] text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        +{yr} Yıl
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setRenewOpen(false)}
                  className="px-4 py-2 rounded-lg text-xs font-medium bg-slate-800 text-slate-300 hover:bg-slate-700 cursor-pointer"
                >
                  İptal
                </button>
                <button
                  onClick={handleRenew}
                  className="px-4 py-2 rounded-lg text-xs font-medium bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer"
                >
                  Teklifi Onayla
                </button>
              </div>
            </div>
          )}

          {isUserPlayer && player.age >= 35 && onRetirePlayer && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-rose-200">
                <span className="font-semibold text-white">Emeklilik Zamanı (35+ Yaş):</span> Oyuncuyu emekliye ayırdığınızda yerine 17-18 yaşında, daha düşük OVL ama yüksek potansiyelli bir genç yetenek kadroya katılır.
              </div>
              {!confirmRetire ? (
                <button
                  onClick={() => setConfirmRetire(true)}
                  className="px-3.5 py-2 rounded-lg bg-rose-600/25 hover:bg-rose-600/40 border border-rose-500/40 text-rose-200 text-xs font-semibold shrink-0 cursor-pointer"
                >
                  Emekli Et (Gençleştir)
                </button>
              ) : (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => {
                      onRetirePlayer(player.id);
                      setConfirmRetire(false);
                      setFeedback(`${player.name} emekliye ayrıldı ve genç yetenek kadroya eklendi.`);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    Onayla
                  </button>
                  <button
                    onClick={() => setConfirmRetire(false)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs cursor-pointer"
                  >
                    Vazgeç
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
            <div className="text-xs text-slate-500">
              {player.dataSourceNote ?? 'Doğrulanmış Sezon Verisi'}
            </div>
            <div className="flex flex-wrap gap-2">
              {isUserPlayer ? (
                <>
                  {onToggleTransferList && (
                    <button
                      onClick={() => onToggleTransferList(player.id)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                        player.isTransferListed
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                          : 'bg-[#162033] text-slate-200 hover:bg-slate-800 border border-white/10'
                      }`}
                    >
                      <Tag className="w-3.5 h-3.5" />
                      {player.isTransferListed ? 'Satılık Listesinden Çıkar' : 'Satılık Listesine Koy'}
                    </button>
                  )}
                  {onToggleLoanList && (
                    <button
                      onClick={() => onToggleLoanList(player.id)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                        player.isLoanListed
                          ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                          : 'bg-[#162033] text-slate-200 hover:bg-slate-800 border border-white/10'
                      }`}
                    >
                      <ArrowRightLeft className="w-3.5 h-3.5" />
                      {player.isLoanListed ? 'Kiralık Listesinden Çıkar' : 'Kiralık Listesine Koy'}
                    </button>
                  )}
                  {onRenewContract && (
                    <button
                      onClick={() => setRenewOpen(!renewOpen)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Sözleşme Yenile
                    </button>
                  )}
                </>
              ) : (
                onOpenTransferModal && (
                  <button
                    onClick={() => {
                      onClose();
                      onOpenTransferModal(player);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer transition-colors"
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5" />
                    Transfer / Kiralama Teklifi Yap
                  </button>
                )
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
