import React from 'react';
import { FORMATIONS, TACTIC_LABELS } from '../data/formations';
import { calculateTeamStrength } from '../engine/matchEngine';
import { CareerState, FormationName, Tactics } from '../types/game';

interface TacticsScreenProps {
  state: CareerState;
  onUpdateTactics: (tactics: Tactics) => void;
}

const FORMATION_NAMES: FormationName[] = ['4-3-3', '4-2-3-1', '4-4-2', '3-5-2', '5-3-2', '4-1-4-1'];

const TACTIC_PRESETS: { name: string; desc: string; patch: Omit<Tactics, 'formation'> }[] = [
  {
    name: 'Dengeli Oyun',
    desc: 'Standart topa sahip olma ve kontrollü savunma dengesi.',
    patch: { attackingMentality: 3, defensiveApproach: 3, pressing: 3, passingStyle: 3, width: 3, defensiveLine: 3, tempo: 3 },
  },
  {
    name: 'Gegenpress',
    desc: 'Önde agresif baskı, yüksek tempo ve hızlı hücum geçişleri.',
    patch: { attackingMentality: 4, defensiveApproach: 4, pressing: 5, passingStyle: 3, width: 4, defensiveLine: 4, tempo: 5 },
  },
  {
    name: 'Tiki-Taka',
    desc: 'Kısa paslarla sabırlı oyun kurma ve yüksek topa sahip olma.',
    patch: { attackingMentality: 4, defensiveApproach: 3, pressing: 4, passingStyle: 5, width: 3, defensiveLine: 4, tempo: 2 },
  },
  {
    name: 'Kontra Atak',
    desc: 'Derin savunma bloğu ve kaptırılan toplarla direkt uzun hücum.',
    patch: { attackingMentality: 2, defensiveApproach: 2, pressing: 2, passingStyle: 1, width: 4, defensiveLine: 1, tempo: 4 },
  },
];

export const TacticsScreen: React.FC<TacticsScreenProps> = ({ state, onUpdateTactics }) => {
  const club = state.clubs[state.userClubId];
  const strength = calculateTeamStrength(club, state.players);
  const slots = FORMATIONS[club.tactics.formation];

  const setSlider = (key: keyof Omit<Tactics, 'formation'>, val: number) => {
    onUpdateTactics({
      ...club.tactics,
      [key]: val,
    });
  };

  const sliderConfigs: {
    key: keyof Omit<Tactics, 'formation'>;
    title: string;
    labels: readonly string[];
  }[] = [
    { key: 'attackingMentality', title: 'Hücum Anlayışı', labels: TACTIC_LABELS.attackingMentality },
    { key: 'defensiveApproach', title: 'Savunma Anlayışı', labels: TACTIC_LABELS.defensiveApproach },
    { key: 'pressing', title: 'Pres Seviyesi', labels: TACTIC_LABELS.pressing },
    { key: 'passingStyle', title: 'Pas Tarzı', labels: TACTIC_LABELS.passingStyle },
    { key: 'width', title: 'Oyun Genişliği', labels: TACTIC_LABELS.width },
    { key: 'defensiveLine', title: 'Savunma Çizgisi', labels: TACTIC_LABELS.defensiveLine },
    { key: 'tempo', title: 'Tempo', labels: TACTIC_LABELS.tempo },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Taktikler ve Diziliş</h1>
          <p className="text-xs text-slate-400 mt-1">
            Takımınızın saha dizilişini ve oyun anlayışını belirleyin. Kadro değişikliklerini Kadro ekranından yapabilirsiniz.
          </p>
        </div>

        {/* Formation selector */}
        <div className="flex flex-wrap gap-1.5 bg-[#0F172A] p-1.5 rounded-xl border border-white/10">
          {FORMATION_NAMES.map((fm) => (
            <button
              key={fm}
              onClick={() => onUpdateTactics({ ...club.tactics, formation: fm })}
              className={`px-3 py-1.5 rounded-lg font-mono-num text-xs font-bold cursor-pointer transition-colors ${
                club.tactics.formation === fm
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-300 hover:bg-white/5'
              }`}
            >
              {fm}
            </button>
          ))}
        </div>
      </div>

      {/* Live Strength Breakdown */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-[#0F172A] border border-white/10 flex items-center justify-between">
          <span className="text-xs text-slate-400">Hücum</span>
          <span className="font-mono-num text-xl font-bold text-rose-400">{strength.attack}</span>
        </div>
        <div className="p-3.5 rounded-xl bg-[#0F172A] border border-white/10 flex items-center justify-between">
          <span className="text-xs text-slate-400">Orta Saha</span>
          <span className="font-mono-num text-xl font-bold text-emerald-400">{strength.midfield}</span>
        </div>
        <div className="p-3.5 rounded-xl bg-[#0F172A] border border-white/10 flex items-center justify-between">
          <span className="text-xs text-slate-400">Savunma</span>
          <span className="font-mono-num text-xl font-bold text-sky-400">{strength.defense}</span>
        </div>
        <div className="p-3.5 rounded-xl bg-[#0F172A] border border-white/10 flex items-center justify-between">
          <span className="text-xs text-slate-400">Kaleci</span>
          <span className="font-mono-num text-xl font-bold text-amber-400">{strength.goalkeeping}</span>
        </div>
      </div>

      {/* Pure Tactics Layout: Formation Blueprint + Tactical Sliders */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Tactical Formation Blueprint (positions only, no squad/bench) */}
        <div className="lg:col-span-5 rounded-2xl bg-[#0F172A] border border-white/10 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h2 className="font-display text-xl font-bold text-white">Diziliş Şeması ({club.tactics.formation})</h2>
            <span className="text-[11px] text-emerald-400 font-semibold">Taktik Pozisyonlar</span>
          </div>

          <div className="relative w-full aspect-[4/5] max-h-[420px] rounded-2xl overflow-hidden border border-emerald-500/30 bg-gradient-to-b from-[#103d27] via-[#0c301f] to-[#0a291a] select-none">
            <svg
              viewBox="0 0 100 120"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full opacity-35 pointer-events-none"
            >
              <rect x="4" y="4" width="92" height="112" fill="none" stroke="#ffffff" strokeWidth="0.6" />
              <line x1="4" y1="60" x2="96" y2="60" stroke="#ffffff" strokeWidth="0.6" />
              <circle cx="50" cy="60" r="11" fill="none" stroke="#ffffff" strokeWidth="0.6" />
              <circle cx="50" cy="60" r="0.8" fill="#ffffff" />
              <rect x="24" y="4" width="52" height="16" fill="none" stroke="#ffffff" strokeWidth="0.6" />
              <rect x="35" y="4" width="30" height="6" fill="none" stroke="#ffffff" strokeWidth="0.6" />
              <rect x="24" y="100" width="52" height="16" fill="none" stroke="#ffffff" strokeWidth="0.6" />
              <rect x="35" y="110" width="30" height="6" fill="none" stroke="#ffffff" strokeWidth="0.6" />
            </svg>

            {slots.map((slot) => (
              <div
                key={slot.index}
                style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
              >
                <div
                  className={`w-10 h-10 rounded-full border-2 flex items-center justify-center font-mono-num text-[11px] font-bold shadow-md ${
                    slot.role === 'GK'
                      ? 'bg-amber-950/90 border-amber-400 text-amber-300'
                      : slot.role === 'DEF'
                      ? 'bg-sky-950/90 border-sky-400 text-sky-200'
                      : slot.role === 'MID'
                      ? 'bg-emerald-950/90 border-emerald-400 text-emerald-200'
                      : 'bg-rose-950/90 border-rose-400 text-rose-200'
                  }`}
                >
                  {slot.label}
                </div>
              </div>
            ))}
          </div>

          {/* Quick Tactical Presets */}
          <div className="space-y-2 pt-1">
            <div className="text-xs font-semibold text-slate-300">Hazır Taktik Şablonları</div>
            <div className="grid grid-cols-2 gap-2">
              {TACTIC_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  onClick={() => onUpdateTactics({ ...club.tactics, ...preset.patch })}
                  className="p-2.5 rounded-xl bg-[#162033] hover:bg-slate-800 border border-white/10 text-left cursor-pointer transition-colors"
                >
                  <div className="text-xs font-semibold text-white">{preset.name}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5 line-clamp-2">{preset.desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Tactical Sliders */}
        <div className="lg:col-span-7 rounded-2xl bg-[#0F172A] border border-white/10 p-5 space-y-5">
          <div className="border-b border-white/10 pb-3">
            <h2 className="font-display text-xl font-bold text-white">Taktik Talimatları</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Tüm ayarlar maç motorunda topa sahip olma, gol beklentisi (xG), pres ve kart riskini doğrudan etkiler.
            </p>
          </div>

          <div className="space-y-4">
            {sliderConfigs.map((cfg) => {
              const val = club.tactics[cfg.key];
              return (
                <div key={cfg.key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-200">{cfg.title}</span>
                    <span className="font-semibold text-emerald-400">{cfg.labels[val - 1]}</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map((step) => (
                      <button
                        key={step}
                        onClick={() => setSlider(cfg.key, step)}
                        aria-label={`${cfg.title} seviye ${step}`}
                        className={`h-8 rounded-md font-mono-num text-[11px] font-semibold cursor-pointer transition-colors ${
                          val === step
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[#162033] text-slate-400 hover:bg-slate-800'
                        }`}
                      >
                        {step}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
