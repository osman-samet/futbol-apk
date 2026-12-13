import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Sparkles, AlertTriangle, LayoutGrid, List } from 'lucide-react';
import { DragDropLineupBoard } from '../components/DragDropLineupBoard';
import { CareerState, Player, Position } from '../types/game';
import { formatMoney, formatPositionTr, positionTextColor } from '../utils/format';
import { autoSelectLineup } from '../data/superLig2025_26';

interface SquadScreenProps {
  state: CareerState;
  onUpdateLineup: (startingXIIds: string[], benchIds: string[]) => void;
  onSelectPlayer: (player: Player) => void;
}

export const SquadScreen: React.FC<SquadScreenProps> = ({
  state,
  onUpdateLineup,
  onSelectPlayer,
}) => {
  const club = state.clubs[state.userClubId];
  const [viewMode, setViewMode] = useState<'list' | 'pitch'>('list');
  const [posFilter, setPosFilter] = useState<'ALL' | Position>('ALL');
  const [sortBy, setSortBy] = useState<'role' | 'overall' | 'condition' | 'age'>('role');
  const [highlightPlayerId, setHighlightPlayerId] = useState<string | null>(null);

  const allClubPlayers = useMemo(
    () => Object.values(state.players).filter((p) => p.clubId === club.id),
    [state.players, club.id]
  );

  const roster = useMemo(() => {
    const filtered =
      posFilter === 'ALL' ? allClubPlayers : allClubPlayers.filter((p) => p.position === posFilter);

    const xiSet = new Set(club.startingXIIds);
    const benchSet = new Set(club.benchIds);

    return filtered.sort((a, b) => {
      if (sortBy === 'overall') return b.overall - a.overall;
      if (sortBy === 'condition') return b.condition - a.condition;
      if (sortBy === 'age') return a.age - b.age;
      const aTier = xiSet.has(a.id) ? 0 : benchSet.has(a.id) ? 1 : 2;
      const bTier = xiSet.has(b.id) ? 0 : benchSet.has(b.id) ? 1 : 2;
      if (aTier !== bTier) return aTier - bTier;
      return b.overall - a.overall;
    });
  }, [allClubPlayers, club.startingXIIds, club.benchIds, posFilter, sortBy]);

  const swapPlayers = (playerAId: string, playerBId: string) => {
    const pA = state.players[playerAId];
    const pB = state.players[playerBId];
    if (!pA || !pB) return;
    if (pA.injuryWeeks > 0 || pA.suspendedMatches > 0 || pB.injuryWeeks > 0 || pB.suspendedMatches > 0) return;

    const xi = [...club.startingXIIds];
    const bench = [...club.benchIds];

    const aInXI = xi.indexOf(playerAId);
    const bInXI = xi.indexOf(playerBId);
    const aInBench = bench.indexOf(playerAId);
    const bInBench = bench.indexOf(playerBId);

    if (aInXI !== -1 && bInXI !== -1) {
      [xi[aInXI], xi[bInXI]] = [xi[bInXI], xi[aInXI]];
    } else if (aInXI !== -1 && bInBench !== -1) {
      xi[aInXI] = playerBId;
      bench[bInBench] = playerAId;
    } else if (bInXI !== -1 && aInBench !== -1) {
      xi[bInXI] = playerAId;
      bench[aInBench] = playerBId;
    } else if (aInXI !== -1 && bInBench === -1 && bInXI === -1) {
      xi[aInXI] = playerBId;
    } else if (bInXI !== -1 && aInBench === -1 && aInXI === -1) {
      xi[bInXI] = playerAId;
    } else if (aInBench !== -1 && bInBench !== -1) {
      [bench[aInBench], bench[bInBench]] = [bench[bInBench], bench[aInBench]];
    } else if (aInBench !== -1) {
      bench[aInBench] = playerBId;
    } else if (bInBench !== -1) {
      bench[bInBench] = playerAId;
    }

    onUpdateLineup(xi, bench);
    setHighlightPlayerId(null);
  };

  const handleOpenPitchSwap = (playerId?: string) => {
    if (playerId) setHighlightPlayerId(playerId);
    setViewMode('pitch');
  };

  const handleAutoPick = () => {
    const { startingXIIds, benchIds } = autoSelectLineup(allClubPlayers, club.tactics.formation);
    onUpdateLineup(startingXIIds, benchIds);
    setHighlightPlayerId(null);
  };

  const xiSet = new Set(club.startingXIIds);
  const benchSet = new Set(club.benchIds);
  const reserveIds = allClubPlayers
    .filter((p) => !xiSet.has(p.id) && !benchSet.has(p.id))
    .sort((a, b) => b.overall - a.overall)
    .map((p) => p.id);

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Kadro Yönetimi</h1>
          <p className="text-xs text-slate-400 mt-1">
            &ldquo;Oyuncu Değiştir&rdquo; butonuna tıkladığınızda İlk 11 sahası açılır; oyuncuları sürükleyip bırakarak değiştirebilirsiniz.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#0F172A] border border-white/10 rounded-xl">
            <button
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                viewMode === 'list' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Kadro Listesi</span>
            </button>
            <button
              onClick={() => setViewMode('pitch')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                viewMode === 'pitch' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>İlk 11 Sahası (Oyuncu Değiştir)</span>
            </button>
          </div>

          <button
            onClick={handleAutoPick}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>En İyi İlk 11&apos;i Seç</span>
          </button>
        </div>
      </div>

      {viewMode === 'pitch' ? (
        <DragDropLineupBoard
          formation={club.tactics.formation}
          startingXIIds={club.startingXIIds}
          benchIds={club.benchIds}
          reserveIds={reserveIds}
          players={state.players}
          highlightPlayerId={highlightPlayerId}
          onSwapPlayers={swapPlayers}
          onSelectPlayer={onSelectPlayer}
        />
      ) : (
        <>
          {/* Filters & Sort */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0F172A] border border-white/10 rounded-xl p-3">
            <div className="flex items-center gap-1 p-1 bg-[#080d1a] rounded-lg">
              {(['ALL', 'GK', 'DEF', 'MID', 'FWD'] as const).map((pos) => (
                <button
                  key={pos}
                  onClick={() => setPosFilter(pos)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                    posFilter === pos ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {pos === 'ALL' ? 'Tümü' : formatPositionTr(pos)}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">Sırala:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="px-3 py-1.5 rounded-lg bg-[#080d1a] border border-white/10 text-xs text-white focus:outline-none"
              >
                <option value="role">İlk 11 / Yedek</option>
                <option value="overall">Güç (Overall)</option>
                <option value="condition">Kondisyon</option>
                <option value="age">Yaş</option>
              </select>
            </div>
          </div>

          {/* Squad Table */}
          <div className="rounded-2xl bg-[#0F172A] border border-white/10 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-slate-400 border-b border-white/10 bg-[#0B1222]">
                    <th className="py-3 px-4 text-left font-medium">Rol</th>
                    <th className="py-3 px-3 text-left font-medium">Mevki</th>
                    <th className="py-3 px-3 text-left font-medium">Oyuncu</th>
                    <th className="py-3 px-3 text-center font-medium">Yaş</th>
                    <th className="py-3 px-3 text-center font-medium">GÜÇ</th>
                    <th className="py-3 px-3 text-left font-medium">Kondisyon</th>
                    <th className="py-3 px-3 text-left font-medium">Moral</th>
                    <th className="py-3 px-3 text-right font-medium">Değer</th>
                    <th className="py-3 px-3 text-center font-medium">G / A</th>
                    <th className="py-3 px-4 text-right font-medium">İşlem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {roster.map((p) => {
                    const inXI = xiSet.has(p.id);
                    const inBench = benchSet.has(p.id);
                    const unavailable = p.injuryWeeks > 0 || p.suspendedMatches > 0;

                    return (
                      <tr
                        key={p.id}
                        className={`hover:bg-white/[0.03] transition-colors ${
                          inXI ? 'bg-emerald-500/[0.04]' : ''
                        }`}
                      >
                        <td className="py-3 px-4 font-semibold whitespace-nowrap">
                          {unavailable ? (
                            <span className="inline-flex items-center gap-1 text-rose-400">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              {p.injuryWeeks > 0 ? `Sakat (${p.injuryWeeks}h)` : `Cezalı (${p.suspendedMatches}m)`}
                            </span>
                          ) : inXI ? (
                            <span className="text-emerald-400">İlk 11</span>
                          ) : inBench ? (
                            <span className="text-sky-400">Yedek</span>
                          ) : (
                            <span className="text-slate-500">Kadro Dışı</span>
                          )}
                        </td>
                        <td className={`py-3 px-3 font-bold whitespace-nowrap ${positionTextColor(p.position)}`}>
                          {formatPositionTr(p.position)}
                          {p.secondaryPositions && p.secondaryPositions.length > 0 && (
                            <span className="text-[10px] text-slate-400 font-normal">
                              /{p.secondaryPositions.map(formatPositionTr).join('/')}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <button
                            onClick={() => onSelectPlayer(p)}
                            className="text-left hover:text-emerald-400 transition-colors cursor-pointer"
                          >
                            <div className="font-semibold text-white">
                              <span className="font-mono-num text-slate-400 mr-1.5">#{p.shirtNumber}</span>
                              {p.name}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {p.nationality}
                              {p.isRegen ? ' · Gençleşen' : ''}
                              {p.isAcademyProspect ? ' · Altyapı' : ''}
                              {p.isTransferListed ? ' · Satılık' : ''}
                            </div>
                          </button>
                        </td>
                        <td className="py-3 px-3 text-center font-mono-num text-slate-300">{p.age}</td>
                        <td className="py-3 px-3 text-center">
                          <span className="font-mono-num font-bold text-white">{p.overall}</span>
                          {p.potential > p.overall && (
                            <span className="font-mono-num text-[10px] text-emerald-400 ml-1">({p.potential})</span>
                          )}
                        </td>
                        <td className="py-3 px-3 w-28">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  p.condition >= 75 ? 'bg-emerald-500' : p.condition >= 55 ? 'bg-amber-500' : 'bg-rose-500'
                                }`}
                                style={{ width: `${p.condition}%` }}
                              />
                            </div>
                            <span className="font-mono-num text-[11px] text-slate-300 w-7">%{Math.round(p.condition)}</span>
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono-num text-slate-300">%{Math.round(p.morale)}</td>
                        <td className="py-3 px-3 text-right font-mono-num text-slate-200 whitespace-nowrap">
                          {formatMoney(p.marketValue)}
                        </td>
                        <td className="py-3 px-3 text-center font-mono-num text-slate-300">
                          {p.goals}/{p.assists}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => handleOpenPitchSwap(p.id)}
                            disabled={unavailable}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer transition-colors disabled:opacity-40 bg-[#162033] hover:bg-emerald-600 text-slate-200 hover:text-white border border-white/10"
                          >
                            <ArrowLeftRight className="w-3 h-3" />
                            <span>Oyuncu Değiştir</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
