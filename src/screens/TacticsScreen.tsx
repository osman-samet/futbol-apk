import React from 'react';
import { DragDropLineupBoard } from '../components/DragDropLineupBoard';
import { TACTIC_LABELS } from '../data/formations';
import { calculateTeamStrength } from '../engine/matchEngine';
import { CareerState, FormationName, Player, Tactics } from '../types/game';

interface TacticsScreenProps {
  state: CareerState;
  onUpdateTactics: (tactics: Tactics) => void;
  onUpdateLineup: (startingXIIds: string[], benchIds: string[]) => void;
  onSelectPlayer: (player: Player) => void;
}

const FORMATION_NAMES: FormationName[] = ['4-3-3', '4-2-3-1', '4-4-2', '3-5-2', '5-3-2', '4-1-4-1'];

export const TacticsScreen: React.FC<TacticsScreenProps> = ({
  state,
  onUpdateTactics,
  onUpdateLineup,
  onSelectPlayer,
}) => {
  const club = state.clubs[state.userClubId];
  const strength = calculateTeamStrength(club, state.players);

  const swapPlayers = (playerAId: string, playerBId: string) => {
    const xi = [...club.startingXIIds];
    const bench = [...club.benchIds];

    const aXI = xi.indexOf(playerAId);
    const bXI = xi.indexOf(playerBId);
    const aBench = bench.indexOf(playerAId);
    const bBench = bench.indexOf(playerBId);

    if (aXI !== -1 && bXI !== -1) {
      [xi[aXI], xi[bXI]] = [xi[bXI], xi[aXI]];
    } else if (aXI !== -1 && bBench !== -1) {
      xi[aXI] = playerBId;
      bench[bBench] = playerAId;
    } else if (bXI !== -1 && aBench !== -1) {
      xi[bXI] = playerAId;
      bench[aBench] = playerBId;
    } else if (aBench !== -1 && bBench !== -1) {
      [bench[aBench], bench[bBench]] = [bench[bBench], bench[aBench]];
    }

    onUpdateLineup(xi, bench);
  };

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
            Oyuncuları sahada sürükleyip bırakarak İlk 11 veya yedeklerle yer değiştirebilirsiniz.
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

      <DragDropLineupBoard
        formation={club.tactics.formation}
        startingXIIds={club.startingXIIds}
        benchIds={club.benchIds}
        players={state.players}
        onSwapPlayers={swapPlayers}
        onSelectPlayer={onSelectPlayer}
      />

      {/* Tactical Sliders */}
      <div className="rounded-2xl bg-[#0F172A] border border-white/10 p-5 space-y-5">
        <div className="border-b border-white/10 pb-3">
          <h2 className="font-display text-xl font-bold text-white">Taktik Talimatları</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Tüm ayarlar maç motorunda topa sahip olma, gol beklentisi (xG), pres ve kart riskini doğrudan etkiler.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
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
                      className={`h-7 rounded-md font-mono-num text-[11px] font-semibold cursor-pointer transition-colors ${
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
  );
};
