import React from 'react';
import { CareerState, LeagueStandingRow } from '../types/game';
import { ClubCrest } from '../components/ClubCrest';

interface StandingsScreenProps {
  state: CareerState;
  standings: LeagueStandingRow[];
}

export const StandingsScreen: React.FC<StandingsScreenProps> = ({ state, standings }) => {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-bold text-white">Süper Lig Puan Durumu</h1>
        <p className="text-xs text-slate-400 mt-1">
          {state.seasonLabel} Sezonu · Galibiyet 3 Puan, Beraberlik 1 Puan, Mağlubiyet 0 Puan
        </p>
      </div>

      {/* Explicit Text Legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300 bg-[#0F172A] border border-white/10 rounded-xl px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
          <span>1. Şampiyonlar Ligi (Direkt)</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-sm bg-sky-500 inline-block" />
          <span>2. Şampiyonlar Ligi Elemeleri</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 inline-block" />
          <span>3-4. UEFA Avrupa / Konferans Ligi</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block" />
          <span>16-18. Küme Düşme Hattı</span>
        </div>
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
              {standings.map((row, idx) => {
                const rank = idx + 1;
                const club = state.clubs[row.clubId];
                const isMe = row.clubId === state.userClubId;

                let zoneColor = 'text-slate-400';
                if (rank === 1) zoneColor = 'text-emerald-400';
                else if (rank === 2) zoneColor = 'text-sky-400';
                else if (rank <= 4) zoneColor = 'text-amber-400';
                else if (rank >= 16) zoneColor = 'text-rose-400';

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
