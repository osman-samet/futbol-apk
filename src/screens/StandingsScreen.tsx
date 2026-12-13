import React, { useMemo, useState } from 'react';
import { CareerState, LeagueStandingRow } from '../types/game';
import { ClubCrest } from '../components/ClubCrest';
import { computeStandings } from '../engine/seasonEngine';
import { getLeagueName } from '../utils/format';

interface StandingsScreenProps {
  state: CareerState;
  standings: LeagueStandingRow[];
}

export const StandingsScreen: React.FC<StandingsScreenProps> = ({ state, standings }) => {
  const [viewLeagueId, setViewLeagueId] = useState<string>(state.leagueId);

  const displayedStandings = useMemo(() => {
    if (viewLeagueId === state.leagueId) return standings;
    return computeStandings(state.clubs, state.fixtures, viewLeagueId);
  }, [viewLeagueId, state.leagueId, state.clubs, state.fixtures, standings]);

  const isSuperLig = viewLeagueId === 'tr-super-lig';
  const is1Lig = viewLeagueId === 'tr-1-lig';
  const isEuro =
    viewLeagueId === 'en-premier-league' ||
    viewLeagueId === 'es-la-liga' ||
    viewLeagueId === 'it-serie-a' ||
    viewLeagueId === 'de-bundesliga' ||
    viewLeagueId === 'fr-ligue-1';
  const uclCut = viewLeagueId === 'fr-ligue-1' ? 2 : 3;
  const totalTeams = displayedStandings.length || 18;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">
            {getLeagueName(viewLeagueId)} Puan Durumu
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {state.seasonLabel} Sezonu · Galibiyet 3 Puan, Beraberlik 1 Puan, Mağlubiyet 0 Puan
          </p>
        </div>

        <div className="space-y-1.5 self-start">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0F172A] border border-white/10 rounded-xl">
            {[
              { id: 'tr-super-lig', label: 'Süper Lig' },
              { id: 'tr-1-lig', label: 'TFF 1. Lig' },
              { id: 'tr-2-lig-beyaz', label: '2. Lig Beyaz' },
              { id: 'tr-2-lig-kirmizi', label: '2. Lig Kırmızı' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setViewLeagueId(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  viewLeagueId === tab.id ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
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
                onClick={() => setViewLeagueId(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  viewLeagueId === tab.id ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Explicit Text Legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300 bg-[#0F172A] border border-white/10 rounded-xl px-4 py-3">
        {isSuperLig ? (
          <>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
              <span>1-2. UEFA Şampiyonlar Ligi</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 inline-block" />
              <span>3-4. UEFA Avrupa / Konferans Ligi</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block" />
              <span>16-18. TFF 1. Lig&apos;e Düşme Hattı</span>
            </div>
          </>
        ) : isEuro ? (
          <>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
              <span>1-{uclCut}. UEFA Şampiyonlar Ligi</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-sky-500 inline-block" />
              <span>{uclCut + 1}-6. UEFA Avrupa / Konferans Ligi</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block" />
              <span>{totalTeams - 2}-{totalTeams}. Küme Düşme Hattı</span>
            </div>
          </>
        ) : is1Lig ? (
          <>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
              <span>1-3. Süper Lig&apos;e Yükselme Hattı</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 inline-block" />
              <span>4-7. Üst Sıra Takip</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block" />
              <span>17-20. TFF 2. Lig&apos;e Düşme Hattı</span>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
              <span>1-2. TFF 1. Lig&apos;e Doğrudan Yükselme Hattı</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 inline-block" />
              <span>3-6. Üst Sıra Takip</span>
            </div>
          </>
        )}
      </div>

      <div className="rounded-2xl bg-[#0F172A] border border-white/10 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-slate-400 border-b border-white/10 bg-[#0B1222]">
                <th className="py-3 px-4 text-left font-medium">#</th>
                <th className="py-3 px-3 text-left font-medium">Kulüp</th>
                <th className="py-3 px-2.5 text-center font-medium">O</th>
                <th className="py-3 px-2.5 text-center font-medium">G</th>
                <th className="py-3 px-2.5 text-center font-medium">B</th>
                <th className="py-3 px-2.5 text-center font-medium">M</th>
                <th className="py-3 px-2.5 text-center font-medium">AG</th>
                <th className="py-3 px-2.5 text-center font-medium">YG</th>
                <th className="py-3 px-2.5 text-center font-medium">AV</th>
                <th className="py-3 px-3 text-center font-medium">Son 5</th>
                <th className="py-3 px-4 text-right font-medium">P</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {displayedStandings.map((row, idx) => {
                const rank = idx + 1;
                const club = state.clubs[row.clubId];
                const isMe = row.clubId === state.userClubId;

                let zoneColor = 'text-slate-400';
                if (isSuperLig) {
                  if (rank <= 2) zoneColor = 'text-emerald-400';
                  else if (rank <= 4) zoneColor = 'text-amber-400';
                  else if (rank >= 16) zoneColor = 'text-rose-400';
                } else if (isEuro) {
                  if (rank <= uclCut) zoneColor = 'text-emerald-400';
                  else if (rank <= 6) zoneColor = 'text-sky-400';
                  else if (rank > totalTeams - 3) zoneColor = 'text-rose-400';
                } else if (is1Lig) {
                  if (rank <= 3) zoneColor = 'text-emerald-400';
                  else if (rank <= 7) zoneColor = 'text-amber-400';
                  else if (rank >= 17) zoneColor = 'text-rose-400';
                } else {
                  if (rank <= 2) zoneColor = 'text-emerald-400';
                  else if (rank <= 6) zoneColor = 'text-amber-400';
                }

                return (
                  <tr
                    key={row.clubId}
                    className={`hover:bg-white/[0.03] ${isMe ? 'bg-emerald-500/12' : ''}`}
                  >
                    <td className={`py-3 px-4 font-mono-num font-bold ${zoneColor}`}>{rank}</td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        <ClubCrest club={club} size={22} />
                        <span className={isMe ? 'font-bold text-emerald-300' : 'font-medium text-white'}>
                          {club.name}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-2.5 text-center font-mono-num text-slate-300">{row.played}</td>
                    <td className="py-3 px-2.5 text-center font-mono-num text-slate-300">{row.won}</td>
                    <td className="py-3 px-2.5 text-center font-mono-num text-slate-300">{row.drawn}</td>
                    <td className="py-3 px-2.5 text-center font-mono-num text-slate-300">{row.lost}</td>
                    <td className="py-3 px-2.5 text-center font-mono-num text-slate-300">{row.goalsFor}</td>
                    <td className="py-3 px-2.5 text-center font-mono-num text-slate-300">{row.goalsAgainst}</td>
                    <td className="py-3 px-2.5 text-center font-mono-num text-slate-200">
                      {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center justify-center gap-1">
                        {row.form.map((f, i) => (
                          <span
                            key={i}
                            className={`font-mono-num text-[10px] font-bold w-4 h-4 flex items-center justify-center rounded ${
                              f === 'G'
                                ? 'bg-emerald-500/20 text-emerald-400'
                                : f === 'B'
                                ? 'bg-amber-500/20 text-amber-400'
                                : 'bg-rose-500/20 text-rose-400'
                            }`}
                          >
                            {f}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num text-sm font-bold text-white">
                      {row.points}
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
