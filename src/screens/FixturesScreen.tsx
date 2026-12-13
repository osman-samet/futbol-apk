import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Trophy } from 'lucide-react';
import { CareerState } from '../types/game';
import { ClubCrest } from '../components/ClubCrest';
import { MatchGoalScorers, getMatchResultLabel } from '../components/MatchGoalScorers';
import { getLeagueTotalWeeks } from '../engine/seasonEngine';
import { getLeagueName, getLeagueShortName } from '../utils/format';

interface FixturesScreenProps {
  state: CareerState;
}

export const FixturesScreen: React.FC<FixturesScreenProps> = ({ state }) => {
  const [selectedWeek, setSelectedWeek] = useState<number>(
    Math.min(state.totalWeeks, state.currentWeek)
  );
  const [selectedLeague, setSelectedLeague] = useState<string>(state.leagueId);
  const [mode, setMode] = useState<'week' | 'my-club' | 'cups'>('week');
  const [cupFilter, setCupFilter] = useState<'all' | 'ucl' | 'domestic'>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const maxLeagueWeeks = getLeagueTotalWeeks(selectedLeague);
  const effectiveWeek = Math.min(selectedWeek, maxLeagueWeeks);

  const weekFixtures = state.fixtures.filter(
    (f) => f.week === effectiveWeek && f.leagueId === selectedLeague
  );
  const myClubFixtures = state.fixtures.filter(
    (f) => f.homeClubId === state.userClubId || f.awayClubId === state.userClubId
  );
  const allCupFixtures = (state.cupFixtures ?? []).slice().sort((a, b) => {
    const wa = a.scheduledAfterWeek ?? 99;
    const wb = b.scheduledAfterWeek ?? 99;
    return wa - wb;
  });
  const cupFixtures = allCupFixtures.filter((f) => {
    if (cupFilter === 'ucl') return f.competition === 'champions_league';
    if (cupFilter === 'domestic') return f.competition !== 'champions_league';
    return true;
  });

  const visibleFixtures =
    mode === 'week' ? weekFixtures : mode === 'my-club' ? myClubFixtures : cupFixtures;

  const seasonTrophies = (state.trophies ?? []).filter(
    (t) => t.seasonLabel === state.seasonLabel
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Fikstür &amp; Kupalar</h1>
          <p className="text-xs text-slate-400 mt-1">
            {state.seasonLabel} {getLeagueName(state.leagueId)}, UEFA Şampiyonlar Ligi, Türkiye Kupası ve Süper Kupa Takvimi
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0F172A] border border-white/10 rounded-xl self-start">
          <button
            onClick={() => setMode('week')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
              mode === 'week' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Haftalık Lig
          </button>
          <button
            onClick={() => setMode('my-club')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
              mode === 'my-club' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Takımımın Maçları
          </button>
          <button
            onClick={() => setMode('cups')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5 ${
              mode === 'cups' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>Kupalar ({allCupFixtures.length})</span>
          </button>
        </div>
      </div>

      {mode === 'week' && (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0F172A] border border-white/10 rounded-xl w-fit">
              {[
                { id: 'tr-super-lig', label: 'Süper Lig' },
                { id: 'tr-1-lig', label: 'TFF 1. Lig' },
                { id: 'tr-2-lig-beyaz', label: '2. Lig Beyaz' },
                { id: 'tr-2-lig-kirmizi', label: '2. Lig Kırmızı' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setSelectedLeague(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    selectedLeague === tab.id ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0F172A] border border-white/10 rounded-xl w-fit">
              {[
                { id: 'en-premier-league', label: 'Premier League' },
                { id: 'es-la-liga', label: 'LaLiga' },
                { id: 'it-serie-a', label: 'Serie A' },
                { id: 'de-bundesliga', label: 'Bundesliga' },
                { id: 'fr-ligue-1', label: 'Ligue 1' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setSelectedLeague(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    selectedLeague === tab.id ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between bg-[#0F172A] border border-white/10 rounded-xl p-3">
            <button
              onClick={() => setSelectedWeek(Math.max(1, effectiveWeek - 1))}
              disabled={effectiveWeek <= 1}
              className="min-h-[38px] px-3 rounded-lg bg-[#162033] hover:bg-slate-800 disabled:opacity-40 text-xs font-medium text-white flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Önceki</span>
            </button>
            <div className="text-center">
              <div className="font-display text-xl font-bold text-white">
                {getLeagueShortName(selectedLeague)} · {effectiveWeek}. Hafta
              </div>
              <div className="text-[11px] text-slate-400">
                {effectiveWeek < state.currentWeek
                  ? 'Tamamlandı'
                  : effectiveWeek === state.currentWeek
                  ? 'Aktif Hafta'
                  : 'Gelecek Hafta'}
              </div>
            </div>
            <button
              onClick={() => setSelectedWeek(Math.min(maxLeagueWeeks, effectiveWeek + 1))}
              disabled={effectiveWeek >= maxLeagueWeeks}
              className="min-h-[38px] px-3 rounded-lg bg-[#162033] hover:bg-slate-800 disabled:opacity-40 text-xs font-medium text-white flex items-center gap-1 cursor-pointer"
            >
              <span>Sonraki</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {mode === 'cups' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0F172A] border border-white/10 rounded-xl w-fit">
            {[
              { id: 'all' as const, label: `Tüm Kupalar (${allCupFixtures.length})` },
              {
                id: 'ucl' as const,
                label: `UEFA Şampiyonlar Ligi (${allCupFixtures.filter((f) => f.competition === 'champions_league').length})`,
              },
              {
                id: 'domestic' as const,
                label: `Türkiye Kupası & Süper Kupa (${allCupFixtures.filter((f) => f.competition !== 'champions_league').length})`,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setCupFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  cupFilter === tab.id
                    ? tab.id === 'ucl'
                      ? 'bg-sky-600 text-white'
                      : 'bg-amber-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {seasonTrophies.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {seasonTrophies.map((t, idx) => (
                <div
                  key={`${t.competition}_${idx}`}
                  className="rounded-xl bg-[#0F172A] border border-amber-500/35 p-4 flex items-center gap-3"
                >
                  <Trophy className="w-6 h-6 text-amber-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] text-amber-300 font-semibold">{t.competition} Şampiyonu</div>
                    <div className="text-sm font-bold text-white truncate">{t.clubName}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="space-y-3">
        {visibleFixtures.map((fix) => {
          const home = state.clubs[fix.homeClubId];
          const away = state.clubs[fix.awayClubId];
          if (!home || !away) return null;
          const isUserMatch =
            fix.homeClubId === state.userClubId || fix.awayClubId === state.userClubId;
          const isExpanded = expandedId === fix.id;
          const isUcl = fix.competition === 'champions_league';
          const goalEvents = fix.events.filter((e) => e.type === 'goal');
          const resultInfo =
            fix.played && fix.homeGoals !== null && fix.awayGoals !== null
              ? getMatchResultLabel(
                  home,
                  away,
                  fix.homeGoals,
                  fix.awayGoals,
                  fix.penaltiesWinnerClubId,
                  fix.penaltyScore
                )
              : null;

          return (
            <div
              key={fix.id}
              className={`rounded-xl border transition-colors ${
                isUserMatch
                  ? 'bg-[#121e34] border-emerald-500/40'
                  : 'bg-[#0F172A] border-white/10'
              }`}
            >
              <div className="px-4 pt-2.5 flex items-center justify-between text-[11px]">
                <span
                  className={
                    mode === 'cups'
                      ? isUcl
                        ? 'text-sky-300 font-semibold'
                        : 'text-amber-300 font-semibold'
                      : 'text-slate-400'
                  }
                >
                  {mode === 'cups'
                    ? `${fix.cupRoundLabel} · ${(fix.scheduledAfterWeek ?? 0)}. Hafta Sonrası`
                    : `${getLeagueShortName(fix.leagueId)} · ${fix.week}. Hafta`}
                </span>
                <span className="text-slate-400 font-mono-num">
                  {fix.played ? 'Maç sonu' : 'Planlı'}
                </span>
              </div>

              <button
                onClick={() => fix.played && setExpandedId(isExpanded ? null : fix.id)}
                className={`w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left ${
                  fix.played ? 'cursor-pointer' : 'cursor-default'
                }`}
              >
                <div className="flex items-center justify-end gap-2.5 flex-1 min-w-0">
                  <span
                    className={`text-xs sm:text-sm truncate text-right ${
                      resultInfo?.winnerSide === 'home'
                        ? 'font-bold text-emerald-400'
                        : resultInfo?.winnerSide === 'away'
                        ? 'font-medium text-slate-400'
                        : fix.homeClubId === state.userClubId
                        ? 'font-bold text-emerald-300'
                        : 'font-medium text-white'
                    }`}
                  >
                    {home.name}
                  </span>
                  <ClubCrest club={home} size={28} />
                </div>

                <div className="min-w-[92px] text-center shrink-0">
                  {fix.played ? (
                    <div>
                      <div className="inline-flex items-center gap-2 font-mono-num text-lg font-bold px-3 py-1 rounded-lg bg-[#080d1a] border border-white/10">
                        <span
                          className={
                            resultInfo?.winnerSide === 'home'
                              ? 'text-emerald-400'
                              : resultInfo?.winnerSide === 'away'
                              ? 'text-slate-400'
                              : 'text-white'
                          }
                        >
                          {fix.homeGoals}
                        </span>
                        <span className="text-slate-500 text-sm">-</span>
                        <span
                          className={
                            resultInfo?.winnerSide === 'away'
                              ? 'text-emerald-400'
                              : resultInfo?.winnerSide === 'home'
                              ? 'text-slate-400'
                              : 'text-white'
                          }
                        >
                          {fix.awayGoals}
                        </span>
                      </div>
                      {resultInfo && (
                        <div
                          className={`text-[10px] font-semibold mt-1 truncate max-w-[140px] mx-auto ${
                            resultInfo.winnerSide === 'draw' ? 'text-slate-400' : 'text-emerald-400'
                          }`}
                        >
                          {resultInfo.label}
                        </div>
                      )}
                    </div>
                  ) : (
                    <span className="font-mono-num text-xs text-slate-400">vs</span>
                  )}
                </div>

                <div className="flex items-center gap-2.5 flex-1 min-w-0">
                  <ClubCrest club={away} size={28} />
                  <span
                    className={`text-xs sm:text-sm truncate ${
                      resultInfo?.winnerSide === 'away'
                        ? 'font-bold text-emerald-400'
                        : resultInfo?.winnerSide === 'home'
                        ? 'font-medium text-slate-400'
                        : fix.awayClubId === state.userClubId
                        ? 'font-bold text-emerald-300'
                        : 'font-medium text-white'
                    }`}
                  >
                    {away.name}
                  </span>
                </div>
              </button>

              {fix.played && goalEvents.length > 0 && (
                <MatchGoalScorers
                  events={fix.events}
                  homeClubId={home.id}
                  awayClubId={away.id}
                  players={state.players}
                  compact
                />
              )}

              {isExpanded && fix.played && (
                <div className="px-4 pb-3.5 pt-2 border-t border-white/5 text-xs text-slate-300 space-y-1">
                  <div className="text-[11px] text-slate-400">
                    Stat: {home.stadium} · Seyirci: {(fix.attendance ?? 0).toLocaleString('tr-TR')}
                    {fix.stats &&
                      ` · Topla Oynama: %${fix.stats.homePossession} - %${fix.stats.awayPossession}`}
                  </div>
                  {fix.penaltiesWinnerClubId && (
                    <div className="text-amber-300 font-medium">
                      Penaltı kazananı: {state.clubs[fix.penaltiesWinnerClubId]?.name} ({fix.penaltyScore})
                    </div>
                  )}
                  {goalEvents.length === 0 && (
                    <div className="text-slate-400">Normal sürede gol sesi çıkmadı.</div>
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
