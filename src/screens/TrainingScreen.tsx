import React, { useMemo, useState } from 'react';
import { Dumbbell, CheckCircle2, TrendingUp, ArrowRightLeft } from 'lucide-react';
import {
  CareerState,
  Player,
  Position,
  TeamTrainingFocus,
  TrainingFocus,
  TrainingIntensity,
} from '../types/game';
import { formatPositionTr, positionTextColor } from '../utils/format';

interface TrainingScreenProps {
  state: CareerState;
  onUpdateTrainingSettings: (focus: TeamTrainingFocus, intensity: TrainingIntensity) => void;
  onUpdatePlayerFocus: (playerId: string, focus: TrainingFocus) => void;
  onUpdatePlayerTargetPosition: (playerId: string, targetPosition: Position | null) => void;
  onStartTrainingProgram: (durationMatches: 3 | 4) => void;
  onSelectPlayer: (player: Player) => void;
}

const TEAM_FOCUSES: { id: TeamTrainingFocus; label: string; desc: string }[] = [
  { id: 'balanced', label: 'Dengeli Gelişim', desc: 'Tüm mevkilere dengeli genel gelişim.' },
  { id: 'attack', label: 'Hücum & Bitiricilik', desc: 'Forvet ve kanatların şut, dribling gelişimi.' },
  { id: 'midfield', label: 'Pas & Oyun Kurma', desc: 'Orta sahaların pas ve tempo kontrolü.' },
  { id: 'defense', label: 'Savunma & Pozisyon', desc: 'Stoper ve beklerin müdahale, savunma gücü.' },
  { id: 'fitness', label: 'Kondisyon & Fizik', desc: 'Fiziksel dayanıklılık ve güç artışı.' },
  { id: 'goalkeeping', label: 'Kaleci Özel', desc: 'Kalecilerin refleks ve pozisyon alma çalışması.' },
];

const INTENSITIES: { id: TrainingIntensity; label: string; note: string }[] = [
  { id: 'light', label: 'Hafif Tempo', note: '+3 Kondisyon · Dengeli gelişim' },
  { id: 'normal', label: 'Normal Tempo', note: '-1 Kondisyon · Standart gelişim' },
  { id: 'intense', label: 'Yoğun Tempo', note: '-4 Kondisyon · Hızlı gelişim' },
];

const PLAYER_FOCUS_OPTIONS: { id: TrainingFocus; label: string }[] = [
  { id: 'balanced', label: 'Takım Planına Uy' },
  { id: 'pace', label: 'Hız' },
  { id: 'shooting', label: 'Şut' },
  { id: 'passing', label: 'Pas' },
  { id: 'dribbling', label: 'Dribling' },
  { id: 'defending', label: 'Savunma' },
  { id: 'physical', label: 'Fizik & Dayanıklılık' },
  { id: 'goalkeeping', label: 'Kalecilik' },
];

const OUTFIELD_POSITIONS: { id: Position; label: string }[] = [
  { id: 'DEF', label: 'Defans (DEF)' },
  { id: 'MID', label: 'Orta Saha (ORT)' },
  { id: 'FWD', label: 'Forvet (FOR)' },
];

export const TrainingScreen: React.FC<TrainingScreenProps> = ({
  state,
  onUpdateTrainingSettings,
  onUpdatePlayerFocus,
  onUpdatePlayerTargetPosition,
  onStartTrainingProgram,
  onSelectPlayer,
}) => {
  const club = state.clubs[state.userClubId];
  const teamFocus = state.teamTrainingFocus ?? 'balanced';
  const intensity = state.trainingIntensity ?? 'normal';
  const activeProgram = state.activeTrainingProgram ?? null;
  const [durationMatches, setDurationMatches] = useState<3 | 4>(state.trainingDurationChoice ?? 3);
  const isSeasonComplete = state.currentWeek > state.totalWeeks;

  const roster = useMemo(
    () =>
      Object.values(state.players)
        .filter((p) => p.clubId === club.id)
        .sort((a, b) => b.overall - a.overall),
    [state.players, club.id]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Antrenman ve Mevki Gelişimi</h1>
          <p className="text-xs text-slate-400 mt-1">
            3 veya 4 maçlık antrenman programı başlatın; oynanan her lig ve kupa maçı sonunda oyuncular XP, OVL ve mevki uyumu kazanır.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-[#0F172A] border border-white/10 rounded-xl">
            {([3, 4] as const).map((dur) => (
              <button
                key={dur}
                type="button"
                disabled={Boolean(activeProgram) || isSeasonComplete || state.isSacked}
                onClick={() => setDurationMatches(dur)}
                className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                  (activeProgram ? activeProgram.totalMatches : durationMatches) === dur
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {dur} Maç
              </button>
            ))}
          </div>

          <button
            onClick={() => onStartTrainingProgram(durationMatches)}
            disabled={Boolean(activeProgram) || isSeasonComplete || state.isSacked}
            className={`px-5 py-3 rounded-xl text-xs font-semibold flex items-center gap-2 shrink-0 cursor-pointer transition-colors ${
              activeProgram || isSeasonComplete || state.isSacked
                ? 'bg-[#162033] border border-emerald-500/30 text-slate-200 cursor-not-allowed'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-950/40'
            }`}
          >
            {activeProgram ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>
                  Program Aktif · {activeProgram.remainingMatches}/{activeProgram.totalMatches} Maç Kaldı
                </span>
              </>
            ) : isSeasonComplete ? (
              <span>Sezon Tamamlandı</span>
            ) : (
              <>
                <Dumbbell className="w-4 h-4" />
                <span>{durationMatches} Maçlık Programı Başlat</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Active Program Progress Banner */}
      {activeProgram && (
        <div className="rounded-2xl bg-[#0F172A] border border-sky-500/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-sky-300">
              Devam Eden {activeProgram.totalMatches} Maçlık Antrenman Programı
            </div>
            <div className="text-xs text-slate-300">
              Tamamlanan maç: {activeProgram.totalMatches - activeProgram.remainingMatches} / {activeProgram.totalMatches} · Kalan:{' '}
              <span className="font-mono-num font-bold text-white">{activeProgram.remainingMatches} maç</span>
            </div>
          </div>
          <div className="w-full sm:w-56 h-2 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-sky-500 transition-all"
              style={{
                width: `${((activeProgram.totalMatches - activeProgram.remainingMatches) / activeProgram.totalMatches) * 100}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Latest Training Report */}
      {state.lastTrainingReport && state.lastTrainingReport.length > 0 && (
        <div className="rounded-2xl bg-[#0F172A] border border-emerald-500/30 p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
            <TrendingUp className="w-4 h-4" />
            <span>Son Antrenman Raporu</span>
          </div>
          <div className="space-y-1 text-xs text-slate-200">
            {state.lastTrainingReport.map((line, i) => (
              <div key={i}>{line}</div>
            ))}
          </div>
        </div>
      )}

      {/* Team Training Focus & Intensity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-2xl bg-[#0F172A] border border-white/10 p-5 space-y-3">
          <h2 className="font-display text-xl font-bold text-white">Takım Antrenman Programı</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {TEAM_FOCUSES.map((item) => {
              const active = teamFocus === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onUpdateTrainingSettings(item.id, intensity)}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                    active
                      ? 'bg-emerald-600/20 border-emerald-500 text-white'
                      : 'bg-[#162033] border-white/10 text-slate-300 hover:border-white/20'
                  }`}
                >
                  <div className="text-xs font-semibold">{item.label}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{item.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-4 rounded-2xl bg-[#0F172A] border border-white/10 p-5 space-y-3">
          <h2 className="font-display text-xl font-bold text-white">Antrenman Yoğunluğu</h2>
          <div className="space-y-2">
            {INTENSITIES.map((item) => {
              const active = intensity === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onUpdateTrainingSettings(teamFocus, item.id)}
                  className={`w-full p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                    active
                      ? 'bg-emerald-600/20 border-emerald-500 text-white'
                      : 'bg-[#162033] border-white/10 text-slate-300 hover:border-white/20'
                  }`}
                >
                  <div className="text-xs font-semibold">{item.label}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{item.note}</div>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-400 pt-1">
            Gerçekçi denge kuralı: Oyuncular potansiyeline ve yaşına bağlı olarak sezon başına en fazla +4 OVL gelişim kaydedebilir. Saha oyuncuları 3-4 maçta yeni mevkiye geçebilir.
          </p>
        </div>
      </div>

      {/* Individual Player Training Table */}
      <div className="rounded-2xl bg-[#0F172A] border border-white/10 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/10 bg-[#0B1222] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-xl font-bold text-white">Bireysel Oyuncu Antrenmanı & Mevki Değişimi</h2>
          </div>
          <span className="text-[11px] text-slate-400">{roster.length} oyuncu</span>
        </div>

        <div className="overflow-x-auto touch-auto">
          <table className="w-full min-w-[940px] text-xs">
            <thead>
              <tr className="text-slate-400 border-b border-white/10 bg-[#0B1222]">
                <th className="py-3 px-4 text-left font-medium">Mevki · Oyuncu</th>
                <th className="py-3 px-3 text-center font-medium">Yaş</th>
                <th className="py-3 px-3 text-center font-medium">GÜÇ / POT</th>
                <th className="py-3 px-3 text-left font-medium">Kondisyon</th>
                <th className="py-3 px-3 text-left font-medium">Gelişim XP</th>
                <th className="py-3 px-3 text-left font-medium">Bireysel Odak</th>
                <th className="py-3 px-4 text-right font-medium">Mevki Değişimi (Antrenman)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {roster.map((p) => {
                const xp = p.trainingXp ?? 0;
                const gains = p.seasonTrainingGains ?? 0;
                const focusVal = p.trainingFocus ?? 'balanced';
                const targetPos = p.trainingTargetPosition ?? '';
                const posProgress = p.trainingPositionProgress ?? 0;

                return (
                  <tr key={p.id} className="hover:bg-white/[0.03]">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <span className={`font-bold w-14 shrink-0 ${positionTextColor(p.position)}`}>
                          {formatPositionTr(p.position)}
                          {p.secondaryPositions && p.secondaryPositions.length > 0 && (
                            <span className="text-[10px] text-slate-400 font-normal">
                              /{p.secondaryPositions.map(formatPositionTr).join('/')}
                            </span>
                          )}
                        </span>
                        <button
                          onClick={() => onSelectPlayer(p)}
                          className="font-semibold text-white hover:text-emerald-400 text-left cursor-pointer"
                        >
                          {p.name}
                          {p.injuryWeeks > 0 && (
                            <span className="ml-2 text-[10px] text-rose-400">
                              (Sakat {p.injuryWeeks}h)
                            </span>
                          )}
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-center font-mono-num text-slate-300">{p.age}</td>
                    <td className="py-3 px-3 text-center font-mono-num whitespace-nowrap">
                      <span className="font-bold text-white">{p.overall}</span>
                      <span className="text-slate-500"> / {p.potential}</span>
                      {gains > 0 && (
                        <span className="ml-1.5 text-[10px] font-bold text-emerald-400">+{gains}</span>
                      )}
                    </td>
                    <td className="py-3 px-3 w-28">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              p.condition >= 75
                                ? 'bg-emerald-500'
                                : p.condition >= 55
                                ? 'bg-amber-500'
                                : 'bg-rose-500'
                            }`}
                            style={{ width: `${p.condition}%` }}
                          />
                        </div>
                        <span className="font-mono-num text-[11px] text-slate-300">
                          %{Math.round(p.condition)}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3 w-36">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-sky-500 transition-all"
                            style={{ width: `${Math.min(100, xp)}%` }}
                          />
                        </div>
                        <span className="font-mono-num text-[11px] text-sky-400 w-9 text-right">
                          %{xp}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <select
                        value={focusVal}
                        onChange={(e) => onUpdatePlayerFocus(p.id, e.target.value as TrainingFocus)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#080d1a] border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500"
                      >
                        {PLAYER_FOCUS_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {p.position === 'GK' ? (
                        <span className="text-[11px] text-slate-500">Kaleci (Sabit)</span>
                      ) : (
                        <div className="inline-flex flex-col items-end gap-1">
                          <select
                            value={targetPos}
                            onChange={(e) =>
                              onUpdatePlayerTargetPosition(
                                p.id,
                                (e.target.value || null) as Position | null
                              )
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-[#080d1a] border border-white/10 text-xs text-white focus:outline-none focus:border-sky-500"
                          >
                            <option value="">Mevki Korunsun</option>
                            {OUTFIELD_POSITIONS.filter((op) => op.id !== p.position).map((op) => (
                              <option key={op.id} value={op.id}>
                                {op.label} mevkiine geç
                              </option>
                            ))}
                          </select>
                          {p.trainingTargetPosition && (
                            <div className="flex items-center gap-1.5 text-[10px] text-sky-300 font-mono-num">
                              <ArrowRightLeft className="w-3 h-3" />
                              <span>
                                {formatPositionTr(p.position)} → {formatPositionTr(p.trainingTargetPosition)} · %{posProgress}
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
