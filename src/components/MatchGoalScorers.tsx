import React from 'react';
import { Club, MatchEvent, Player } from '../types/game';

interface MatchGoalScorersProps {
  events: MatchEvent[];
  homeClubId: string;
  awayClubId: string;
  players: Record<string, Player>;
  compact?: boolean;
}

export const SoccerBallTinyIcon: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="10.5" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
    <polygon points="12,6.5 16.5,9.8 14.8,15 9.2,15 7.5,9.8" fill="#0f172a" />
    <path
      d="M12 6.5V2M16.5 9.8l4.2-1.5M14.8 15l2.8 4.2M9.2 15l-2.8 4.2M7.5 9.8L3.3 8.3"
      stroke="#0f172a"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
  </svg>
);

export function getMatchResultLabel(
  homeClub: Club,
  awayClub: Club,
  homeGoals: number,
  awayGoals: number,
  penaltiesWinnerClubId?: string,
  penaltyScore?: string
): { winnerSide: 'home' | 'away' | 'draw'; label: string } {
  if (homeGoals > awayGoals) {
    return { winnerSide: 'home', label: `${homeClub.name} Kazandı` };
  }
  if (awayGoals > homeGoals) {
    return { winnerSide: 'away', label: `${awayClub.name} Kazandı` };
  }
  if (penaltiesWinnerClubId) {
    const winClub = penaltiesWinnerClubId === homeClub.id ? homeClub : awayClub;
    return {
      winnerSide: penaltiesWinnerClubId === homeClub.id ? 'home' : 'away',
      label: `Penaltılarla ${winClub.name} Kazandı${penaltyScore ? ` (${penaltyScore})` : ''}`,
    };
  }
  return { winnerSide: 'draw', label: 'Berabere' };
}

export const MatchGoalScorers: React.FC<MatchGoalScorersProps> = ({
  events,
  homeClubId,
  awayClubId,
  players,
  compact = false,
}) => {
  const goalEvents = events
    .filter((e) => e.type === 'goal')
    .slice()
    .sort((a, b) => a.minute - b.minute);

  if (goalEvents.length === 0) return null;

  const homeGoals = goalEvents.filter((e) => e.clubId === homeClubId);
  const awayGoals = goalEvents.filter((e) => e.clubId === awayClubId);

  const renderEntry = (ev: MatchEvent) => {
    const scorerName = players[ev.playerId ?? '']?.name ?? 'Gol';
    return (
      <div key={ev.id} className="leading-snug truncate">
        <span className="text-slate-200">{scorerName}</span>{' '}
        <span className="font-mono-num text-slate-400">{ev.minute}&apos;</span>
      </div>
    );
  };

  return (
    <div
      className={`border-t border-white/10 ${
        compact ? 'px-4 py-2.5 text-[11px]' : 'mt-5 pt-4 text-xs sm:text-[13px]'
      }`}
    >
      <div className="grid grid-cols-[1fr_24px_1fr] items-start gap-2 max-w-3xl mx-auto">
        <div className="text-left space-y-1 min-w-0">
          {homeGoals.map(renderEntry)}
        </div>
        <div className="flex justify-center pt-0.5">
          <SoccerBallTinyIcon className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
        </div>
        <div className="text-right space-y-1 min-w-0">
          {awayGoals.map(renderEntry)}
        </div>
      </div>
    </div>
  );
};
