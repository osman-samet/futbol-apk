import React, { useMemo, useState } from 'react';
import { Trophy, Globe2 } from 'lucide-react';
import { LEAGUE_CATALOG } from '../data/superLig2025_26';
import { CareerState, Player } from '../types/game';
import { ClubCrest } from '../components/ClubCrest';
import { formatMoney, getLeagueName, getPlayerAvgRating } from '../utils/format';

interface StatsScreenProps {
  state: CareerState;
  onSelectPlayer: (player: Player) => void;
}

export const StatsScreen: React.FC<StatsScreenProps> = ({ state, onSelectPlayer }) => {
  const [scopeLeague, setScopeLeague] = useState<string>(state.leagueId);

  const allPlayers = useMemo(
    () =>
      Object.values(state.players).filter((p) => {
        if (p.clubId === null) return false;
        if (scopeLeague === 'ALL') return true;
        return state.clubs[p.clubId]?.leagueId === scopeLeague;
      }),
    [state.players, state.clubs, scopeLeague]
  );

  const topScorers = useMemo(
    () => [...allPlayers].sort((a, b) => b.goals - a.goals || b.overall - a.overall).slice(0, 10),
    [allPlayers]
  );

  const topAssists = useMemo(
    () => [...allPlayers].sort((a, b) => b.assists - a.assists || b.overall - a.overall).slice(0, 10),
    [allPlayers]
  );

  const topRated = useMemo(
    () =>
      allPlayers
        .filter((p) => p.ratingCount > 0)
        .sort(
          (a, b) =>
            b.ratingSum / Math.max(1, b.ratingCount) - a.ratingSum / Math.max(1, a.ratingCount)
        )
        .slice(0, 10),
    [allPlayers]
  );

  const topKeepers = useMemo(
    () =>
      allPlayers
        .filter((p) => p.position === 'GK')
        .sort((a, b) => b.cleanSheets - a.cleanSheets || b.overall - a.overall)
        .slice(0, 6),
    [allPlayers]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Sezon İstatistikleri ve Kariyer</h1>
          <p className="text-xs text-slate-400 mt-1">
            {state.seasonLabel}{' '}
            {scopeLeague === 'ALL' ? 'Tüm Türkiye & Avrupa Ligleri' : getLeagueName(scopeLeague)} oyuncu liderlikleri ve kariyer arşivi
          </p>
        </div>

        <div className="space-y-1.5 self-start">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0F172A] border border-white/10 rounded-xl">
            {[
              { id: 'tr-super-lig', label: 'Süper Lig' },
              { id: 'tr-1-lig', label: '1. Lig' },
              { id: 'tr-2-lig-beyaz', label: '2. Lig Beyaz' },
              { id: 'tr-2-lig-kirmizi', label: '2. Lig Kırmızı' },
              { id: 'ALL', label: 'Tümü' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setScopeLeague(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  scopeLeague === tab.id ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0F172A] border border-white/10 rounded-xl">
            {[
              { id: 'en-premier-league', label: 'Premier League' },
              { id: 'es-la-liga', label: 'LaLiga' },
              { id: 'it-serie-a', label: 'Serie A' },
              { id: 'de-bundesliga', label: 'Bundesliga' },
              { id: 'fr-ligue-1', label: 'Ligue 1' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setScopeLeague(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  scopeLeague === tab.id ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 3 Main Leaderboards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Gol Krallığı */}
        <div className="rounded-2xl bg-[#0F172A] border border-white/10 p-5 space-y-3">
          <h2 className="font-display text-xl font-bold text-white">Gol Krallığı</h2>
          <div className="divide-y divide-white/5 text-xs">
            {topScorers.map((p, idx) => {
              const c = p.clubId ? state.clubs[p.clubId] : null;
              return (
                <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                  <button
                    onClick={() => onSelectPlayer(p)}
                    className="flex items-center gap-2.5 min-w-0 text-left hover:text-emerald-400 cursor-pointer"
                  >
                    <span className="font-mono-num text-slate-400 w-4">{idx + 1}</span>
                    {c && <ClubCrest club={c} size={20} />}
                    <div className="min-w-0">
                      <div className="font-medium text-white truncate">{p.name}</div>
                      <div className="text-[11px] text-slate-400">{c?.shortName} · {p.appearances} maç</div>
                    </div>
                  </button>
                  <span className="font-mono-num text-base font-bold text-emerald-400">{p.goals}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Asist Krallığı */}
        <div className="rounded-2xl bg-[#0F172A] border border-white/10 p-5 space-y-3">
          <h2 className="font-display text-xl font-bold text-white">Asist Krallığı</h2>
          <div className="divide-y divide-white/5 text-xs">
            {topAssists.map((p, idx) => {
              const c = p.clubId ? state.clubs[p.clubId] : null;
              return (
                <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                  <button
                    onClick={() => onSelectPlayer(p)}
                    className="flex items-center gap-2.5 min-w-0 text-left hover:text-emerald-400 cursor-pointer"
                  >
                    <span className="font-mono-num text-slate-400 w-4">{idx + 1}</span>
                    {c && <ClubCrest club={c} size={20} />}
                    <div className="min-w-0">
                      <div className="font-medium text-white truncate">{p.name}</div>
                      <div className="text-[11px] text-slate-400">{c?.shortName} · {p.appearances} maç</div>
                    </div>
                  </button>
                  <span className="font-mono-num text-base font-bold text-sky-400">{p.assists}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* En Yüksek Maç Puanı */}
        <div className="rounded-2xl bg-[#0F172A] border border-white/10 p-5 space-y-3">
          <h2 className="font-display text-xl font-bold text-white">Ortalama Puan Liderleri</h2>
          <div className="divide-y divide-white/5 text-xs">
            {topRated.length > 0 ? (
              topRated.map((p, idx) => {
                const c = p.clubId ? state.clubs[p.clubId] : null;
                return (
                  <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                    <button
                      onClick={() => onSelectPlayer(p)}
                      className="flex items-center gap-2.5 min-w-0 text-left hover:text-emerald-400 cursor-pointer"
                    >
                      <span className="font-mono-num text-slate-400 w-4">{idx + 1}</span>
                      {c && <ClubCrest club={c} size={20} />}
                      <div className="min-w-0">
                        <div className="font-medium text-white truncate">{p.name}</div>
                        <div className="text-[11px] text-slate-400">{c?.shortName} · {p.appearances} maç</div>
                      </div>
                    </button>
                    <span className="font-mono-num text-base font-bold text-amber-400">
                      {getPlayerAvgRating(p.ratingSum, p.ratingCount)}
                    </span>
                  </div>
                );
              })
            ) : (
              <div className="py-6 text-center text-slate-400">
                İlk hafta maçları oynandıktan sonra oyuncu puanları burada listelenir.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Goalkeepers + Career History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-2xl bg-[#0F172A] border border-white/10 p-5 space-y-3">
          <h2 className="font-display text-xl font-bold text-white">Gol Yemeden Bitirilen Maç (Kaleciler)</h2>
          <div className="divide-y divide-white/5 text-xs">
            {topKeepers.map((p) => {
              const c = p.clubId ? state.clubs[p.clubId] : null;
              return (
                <div key={p.id} className="py-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    {c && <ClubCrest club={c} size={20} />}
                    <div>
                      <div className="font-medium text-white">{p.name}</div>
                      <div className="text-[11px] text-slate-400">{c?.name}</div>
                    </div>
                  </div>
                  <span className="font-mono-num font-bold text-emerald-400">{p.cleanSheets} maç</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl bg-[#0F172A] border border-white/10 p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400" />
            <h2 className="font-display text-xl font-bold text-white">Kariyer Geçmişi</h2>
          </div>
          {state.history.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-slate-400 border-b border-white/10">
                    <th className="py-2 text-left">Sezon</th>
                    <th className="py-2 text-left">Kulüp</th>
                    <th className="py-2 text-center">Sıra</th>
                    <th className="py-2 text-center">Puan</th>
                    <th className="py-2 text-left">Sonuç</th>
                    <th className="py-2 text-right">Ödül</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {state.history.map((h) => (
                    <tr key={h.seasonLabel}>
                      <td className="py-2.5 font-mono-num text-white">{h.seasonLabel}</td>
                      <td className="py-2.5 text-slate-200">{h.clubName}</td>
                      <td className="py-2.5 text-center font-mono-num font-bold text-emerald-400">{h.finalPosition}.</td>
                      <td className="py-2.5 text-center font-mono-num text-white">{h.points}</td>
                      <td className="py-2.5 text-slate-300">{h.outcome}</td>
                      <td className="py-2.5 text-right font-mono-num text-emerald-400">{formatMoney(h.prizeMoney)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-6 text-xs text-slate-400">
              Sezon sonunda dereceleriniz, kazandığınız ödüller ve şampiyonluk arşivi burada kaydedilir.
            </div>
          )}
        </div>
      </div>

      {/* Extensible Architecture Leagues Roadmap */}
      <div className="rounded-2xl bg-[#0F172A] border border-white/10 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Globe2 className="w-4 h-4 text-emerald-400" />
          <h2 className="font-display text-xl font-bold text-white">Genişletilebilir Lig Mimarisi</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {LEAGUE_CATALOG.map((lg) => (
            <div key={lg.id} className="p-3.5 rounded-xl bg-[#162033] border border-white/5 space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">{lg.name}</span>
                <span className={lg.status === 'active' ? 'text-emerald-400 font-semibold' : 'text-slate-400'}>
                  {lg.status === 'active' ? 'Aktif' : 'Planlandı'}
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                {lg.country} · {lg.teamCount} Takım · {lg.season}
              </div>
              <div className="text-[11px] text-slate-300">{lg.description}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
