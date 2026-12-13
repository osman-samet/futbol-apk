import React, { useMemo } from 'react';
import { Dumbbell, CheckCircle2, TrendingUp } from 'lucide-react';
import {
  CareerState,
  Player,
  TeamTrainingFocus,
  TrainingFocus,
  TrainingIntensity,
} from '../types/game';
import { formatPositionTr, positionTextColor } from '../utils/format';

interface TrainingScreenProps {
  state: CareerState;
  onUpdateTrainingSettings: (focus: TeamTrainingFocus, intensity: TrainingIntensity) => void;
  onUpdatePlayerFocus: (playerId: string, focus: TrainingFocus) => void;
  onRunWeeklyTraining: () => void;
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
  { id: 'light', label: 'Hafif Tempo', note: '+4 Kondisyon · Yavaş gelişim' },
  { id: 'normal', label: 'Normal Tempo', note: '-2 Kondisyon · Dengeli gelişim' },
  { id: 'intense', label: 'Yoğun Tempo', note: '-6 Kondisyon · Hızlı gelişim' },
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

export const TrainingScreen: React.FC<TrainingScreenProps> = ({
  state,
  onUpdateTrainingSettings,
  onUpdatePlayerFocus,
  onRunWeeklyTraining,
  onSelectPlayer,
}) => {
  const club = state.clubs[state.userClubId];
  const teamFocus = state.teamTrainingFocus ?? 'balanced';
  const intensity = state.trainingIntensity ?? 'normal';
  const isSeasonComplete = state.currentWeek > state.totalWeeks;
  const alreadyTrainedThisWeek = state.lastTrainingWeek === state.currentWeek;

  const roster = useMemo(
    () =>
      Object.values(state.players)
        .filter((p) => p.clubId === club.id)
        .sort((a, b) => b.overall - a.overall),
    [state.players, club.id]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Antrenman ve Oyuncu Gelişimi</h1>
          <p className="text-xs text-slate-400 mt-1">
            Haftada bir takım antrenmanı yaptırarak oyuncuların özelliklerini ve OVL gücünü dengeli şekilde geliştirin.
          </p>
        </div>

        <button
          onClick={onRunWeeklyTraining}
          disabled={alreadyTrainedThisWeek || isSeasonComplete || state.isSacked}
          className={`px-5 py-3 rounded-xl text-xs font-semibold flex items-center gap-2 shrink-0 cursor-pointer transition-colors ${
            alreadyTrainedThisWeek || isSeasonComplete || state.isSacked
              ? 'bg-[#162033] border border-white/10 text-slate-400 cursor-not-allowed'
              : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-950/40'
          }`}
        >
          {alreadyTrainedThisWeek ? (
            <>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>{state.currentWeek}. Hafta Antrenmanı Tamamlandı</span>
            </>
          ) : isSeasonComplete ? (
            <span>Sezon Tamamlandı</span>
          ) : (
            <>
              <Dumbbell className="w-4 h-4" />
              <span>{state.currentWeek}. Hafta Antrenmanını Başlat</span>
            </>
          )}
        </button>
      </div>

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
          <h2 className="font-display text-xl font-bold text-white">Haftalık Takım Antrenman Programı</h2>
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
            Gerçekçi denge kuralı: Oyuncular potansiyeline ve yaşına bağlı olarak sezon başına en fazla +3 OVL gelişim kaydedebilir.
          </p>
        </div>
      </div>

      {/* Individual Player Training Table */}
      <div className="rounded-2xl bg-[#0F172A] border border-white/10 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/10 bg-[#0B1222] flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-white">Bireysel Oyuncu Antrenmanı</h2>
          <span className="text-[11px] text-slate-400">{roster.length} oyuncu</span>
        </div>

        <div className="overflow-x-auto touch-auto">
          <table className="w-full min-w-[760px] text-xs">
            <thead>
              <tr className="text-slate-400 border-b border-white/10 bg-[#0B1222]">
                <th className="py-3 px-4 text-left font-medium">Mevki · Oyuncu</th>
                <th className="py-3 px-3 text-center font-medium">Yaş</th>
                <th className="py-3 px-3 text-center font-medium">GÜÇ / POT</th>
                <th className="py-3 px-3 text-left font-medium">Kondisyon</th>
                <th className="py-3 px-3 text-left font-medium">Gelişim İlerlemesi</th>
                <th className="py-3 px-4 text-right font-medium">Bireysel Odak</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {roster.map((p) => {
                const xp = p.trainingXp ?? 0;
                const gains = p.seasonTrainingGains ?? 0;
                const focusVal = p.trainingFocus ?? 'balanced';
                return (
                  <tr key={p.id} className="hover:bg-white/[0.03]">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <span className={`font-bold w-8 shrink-0 ${positionTextColor(p.position)}`}>
                          {formatPositionTr(p.position)}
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
                    <td className="py-3 px-3 w-32">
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
                    <td className="py-3 px-3 w-44">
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
                    <td className="py-3 px-4 text-right">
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
