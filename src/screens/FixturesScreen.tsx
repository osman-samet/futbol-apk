import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CareerState } from '../types/game';
import { ClubCrest } from '../components/ClubCrest';

interface FixturesScreenProps {
  state: CareerState;
}

export const FixturesScreen: React.FC<FixturesScreenProps> = ({ state }) => {
  const [selectedWeek, setSelectedWeek] = useState<number>(
    Math.min(state.totalWeeks, state.currentWeek)
  );
  const [mode, setMode] = useState<'week' | 'my-club'>('week');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const weekFixtures = state.fixtures.filter((f) => f.week === selectedWeek);
  const myClubFixtures = state.fixtures.filter(
    (f) => f.homeClubId === state.userClubId || f.awayClubId === state.userClubId
  );

  const visibleFixtures = mode === 'week' ? weekFixtures : myClubFixtures;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Lig Fikstürü</h1>
          <p className="text-xs text-slate-400 mt-1">
            {state.seasonLabel} Türkiye Süper Lig · 34 Haftalık Çift Devreli Takvim
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#0F172A] border border-white/10 rounded-xl self-start">
          <button
            onClick={() => setMode('week')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
              mode === 'week' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Haftalık Program
          </button>
          <button
            onClick={() => setMode('my-club')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
              mode === 'my-club' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Takımımın Fikstürü
          </button>
        </div>
      </div>

      {mode === 'week' && (
        <div className="flex items-center justify-between bg-[#0F172A] border border-white/10 rounded-xl p-3">
          <button
            onClick={() => setSelectedWeek((w) => Math.max(1, w - 1))}
            disabled={selectedWeek <= 1}
            className="min-h-[38px] px-3 rounded-lg bg-[#162033] hover:bg-slate-800 disabled:opacity-40 text-xs font-medium text-white flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Önceki</span>
          </button>
          <div className="text-center">
            <div className="font-display text-xl font-bold text-white">{selectedWeek}. Hafta</div>
            <div className="text-[11px] text-slate-400">
              {selectedWeek < state.currentWeek
                ? 'Tamamlandı'
                : selectedWeek === state.currentWeek
                ? 'Aktif Hafta'
                : 'Gelecek Hafta'}
            </div>
          </div>
          <button
            onClick={() => setSelectedWeek((w) => Math.min(state.totalWeeks, w + 1))}
            disabled={selectedWeek >= state.totalWeeks}
            className="min-h-[38px] px-3 rounded-lg bg-[#162033] hover:bg-slate-800 disabled:opacity-40 text-xs font-medium text-white flex items-center gap-1 cursor-pointer"
          >
            <span>Sonraki</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="space-y-2.5">
        {visibleFixtures.map((fix) => {
          const home = state.clubs[fix.homeClubId];
          const away = state.clubs[fix.awayClubId];
          const isUserMatch =
            fix.homeClubId === state.userClubId || fix.awayClubId === state.userClubId;
          const isExpanded = expandedId === fix.id;
          const goalEvents = fix.events.filter((e) => e.type === 'goal');

          return (
            <div
              key={fix.id}
              className={`rounded-xl border transition-colors ${
                isUserMatch
                  ? 'bg-[#121e34] border-emerald-500/40'
                  : 'bg-[#0F172A] border-white/10'
              }`}
            >
              <button
                onClick={() => fix.played && setExpandedId(isExpanded ? null : fix.id)}
                className={`w-full p-4 flex items-center justify-between gap-3 text-left ${
                  fix.played ? 'cursor-pointer' : 'cursor-default'
                }`}
              >
                <div className="text-[11px] text-slate-400 w-14 shrink-0 font-mono-num">
                  {mode === 'my-club' ? `${fix.week}. Hft` : home.stadium.split(' ')[0]}
                </div>

                <div className="flex items-center justify-end gap-2.5 flex-1 min-w-0">
                  <span
                    className={`text-xs sm:text-sm truncate text-right ${
                      fix.homeClubId === state.userClubId ? 'font-bold text-emerald-300' : 'font-medium text-white'
                    }`}
                  >
                    {home.name}
                  </span>
                  <ClubCrest club={home} size={26} />
                </div>

                <div className="w-16 text-center shrink-0">
                  {fix.played ? (
                    <span className="font-mono-num text-base font-bold text-white px-2.5 py-1 rounded-lg bg-[#080d1a] border border-white/10">
                      {fix.homeGoals} - {fix.awayGoals}
                    </span>
                  ) : (
                    <span className="font-mono-num text-xs text-slate-400">vs</span>
                  )}
                </div>

                <div className="flex items-center gap-2.5 flex-1 min-w-0">
                  <ClubCrest club={away} size={26} />
                  <span
                    className={`text-xs sm:text-sm truncate ${
                      fix.awayClubId === state.userClubId ? 'font-bold text-emerald-300' : 'font-medium text-white'
                    }`}
                  >
                    {away.name}
                  </span>
                </div>
              </button>

              {isExpanded && fix.played && (
                <div className="px-4 pb-4 pt-2 border-t border-white/5 text-xs text-slate-300 space-y-1.5">
                  <div className="text-[11px] text-slate-400">
                    Stat: {home.stadium} · Seyirci: {(fix.attendance ?? 0).toLocaleString('tr-TR')}
                    {fix.stats && ` · Topla Oynama: %${fix.stats.homePossession} - %${fix.stats.awayPossession}`}
                  </div>
                  {goalEvents.length > 0 ? (
                    <div className="flex flex-wrap gap-x-4 gap-y-1">
                      {goalEvents.map((g) => (
                        <span key={g.id} className="text-emerald-300">
                          {g.minute}&apos; {state.players[g.playerId ?? '']?.name ?? 'Gol'} (
                          {state.clubs[g.clubId ?? '']?.shortName})
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div className="text-slate-400">Gol sesi çıkmadı.</div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
