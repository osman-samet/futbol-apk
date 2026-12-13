import React, { useState } from 'react';
import { GripVertical, ArrowLeftRight, Lock } from 'lucide-react';
import { FORMATIONS, getEffectiveOverall, getPositionFitPenalty } from '../data/formations';
import { FormationName, Player } from '../types/game';
import { formatPositionTr, positionTextColor } from '../utils/format';

interface DragDropLineupBoardProps {
  formation: FormationName;
  startingXIIds: string[];
  benchIds: string[];
  reserveIds?: string[];
  players: Record<string, Player>;
  liveStamina?: Record<string, number>;
  redCards?: Set<string>;
  yellowCards?: Record<string, number>;
  lockedBenchIds?: Set<string>;
  highlightPlayerId?: string | null;
  subsRemaining?: number;
  isLiveMatch?: boolean;
  onSwapPlayers: (playerAId: string, playerBId: string) => void;
  onSelectPlayer?: (player: Player) => void;
}

export const DragDropLineupBoard: React.FC<DragDropLineupBoardProps> = ({
  formation,
  startingXIIds,
  benchIds,
  reserveIds = [],
  players,
  liveStamina,
  redCards,
  yellowCards,
  lockedBenchIds,
  highlightPlayerId,
  subsRemaining,
  isLiveMatch = false,
  onSwapPlayers,
  onSelectPlayer,
}) => {
  const slots = FORMATIONS[formation];
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [tapSelectedId, setTapSelectedId] = useState<string | null>(highlightPlayerId ?? null);

  const activeSelection = tapSelectedId ?? highlightPlayerId ?? null;

  const isBlocked = (pid: string): boolean => {
    const p = players[pid];
    if (!p) return true;
    if (p.injuryWeeks > 0 || p.suspendedMatches > 0) return true;
    if (redCards?.has(pid)) return true;
    if (lockedBenchIds?.has(pid)) return true;
    return false;
  };

  const handleDragStart = (e: React.DragEvent, pid: string) => {
    if (isBlocked(pid)) {
      e.preventDefault();
      return;
    }
    setDraggedId(pid);
    e.dataTransfer.setData('text/plain', pid);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, targetPid: string) => {
    e.preventDefault();
    if (isBlocked(targetPid)) return;
    if (draggedId && draggedId !== targetPid) {
      setDropTargetId(targetPid);
    }
  };

  const handleDrop = (e: React.DragEvent, targetPid: string) => {
    e.preventDefault();
    const sourcePid = e.dataTransfer.getData('text/plain') || draggedId;
    setDraggedId(null);
    setDropTargetId(null);
    if (!sourcePid || sourcePid === targetPid) return;
    if (isBlocked(sourcePid) || isBlocked(targetPid)) return;
    onSwapPlayers(sourcePid, targetPid);
    setTapSelectedId(null);
  };

  const handleTap = (pid: string) => {
    if (isBlocked(pid)) return;
    if (!activeSelection) {
      setTapSelectedId(pid);
      return;
    }
    if (activeSelection === pid) {
      setTapSelectedId(null);
      return;
    }
    onSwapPlayers(activeSelection, pid);
    setTapSelectedId(null);
  };

  const benchList = benchIds.map((id) => players[id]).filter(Boolean);
  const reserveList = reserveIds.map((id) => players[id]).filter(Boolean);

  let totalEffOvr = 0;
  let validSlotCount = 0;
  let outOfPosCount = 0;
  slots.forEach((slot, idx) => {
    const pid = startingXIIds[idx];
    const p = pid ? players[pid] : undefined;
    if (!p) return;
    const pen = getPositionFitPenalty(p, slot.role, slot.label);
    if (pen > 0) outOfPosCount++;
    totalEffOvr += getEffectiveOverall(p, slot.role, slot.label);
    validSlotCount++;
  });
  const avgEffOvr = validSlotCount > 0 ? Math.round(totalEffOvr / validSlotCount) : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: İlk 11 Interactive Pitch */}
      <div className="lg:col-span-7 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-emerald-400">
            İlk 11 Sahası ({formation}) — Sürükle ve Bırak ile Değiştir
          </span>
          <div className="flex items-center gap-3">
            <span className="font-mono-num text-slate-300">
              İlk 11 Ort. OVL: <strong className="text-white">{avgEffOvr}</strong>
            </span>
            {outOfPosCount > 0 && (
              <span className="font-mono-num text-amber-400 font-semibold">
                {outOfPosCount} Mevki Dışı (-OVL)
              </span>
            )}
            {isLiveMatch && typeof subsRemaining === 'number' && (
              <span className="font-mono-num text-slate-300">Kalan Hak: {subsRemaining}/5</span>
            )}
          </div>
        </div>

        <div className="relative w-full aspect-[4/5] sm:aspect-[10/11] max-h-[560px] rounded-2xl overflow-hidden border border-emerald-500/35 bg-gradient-to-b from-[#103d27] via-[#0c301f] to-[#0a291a] shadow-2xl select-none">
          {/* Chalk Pitch Lines */}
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

          {slots.map((slot, idx) => {
            const pid = startingXIIds[idx];
            const p = pid ? players[pid] : undefined;
            if (!p || !pid) return null;

            const isSel = activeSelection === pid;
            const isDrop = dropTargetId === pid;
            const sentOff = redCards?.has(pid);
            const hasYellow = (yellowCards?.[pid] ?? 0) > 0;
            const cond = Math.round(liveStamina ? (liveStamina[pid] ?? p.condition) : p.condition);
            const penalty = getPositionFitPenalty(p, slot.role, slot.label);
            const effOvr = getEffectiveOverall(p, slot.role, slot.label);
            const mismatch = penalty > 0;
            const heavyMismatch = penalty >= 14;

            return (
              <div
                key={slot.index}
                style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                draggable={!sentOff}
                onDragStart={(e) => handleDragStart(e, pid)}
                onDragOver={(e) => handleDragOver(e, pid)}
                onDragLeave={() => setDropTargetId(null)}
                onDrop={(e) => handleDrop(e, pid)}
                onClick={() => handleTap(pid)}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center z-10 cursor-grab active:cursor-grabbing"
              >
                <div
                  className={`relative w-12 h-12 sm:w-13 sm:h-13 rounded-full border-2 flex flex-col items-center justify-center transition-transform shadow-lg ${
                    sentOff
                      ? 'bg-rose-950 border-rose-500 opacity-60'
                      : isDrop
                      ? 'bg-emerald-500 border-white scale-115 text-white ring-4 ring-emerald-400/40'
                      : isSel
                      ? 'bg-emerald-600 border-white scale-110 text-white'
                      : heavyMismatch
                      ? 'bg-[#0F172A] border-rose-500 text-white hover:scale-105'
                      : mismatch
                      ? 'bg-[#0F172A] border-amber-400 text-white hover:scale-105'
                      : 'bg-[#0F172A] border-emerald-400 text-white hover:scale-105'
                  }`}
                >
                  <span
                    className={`font-mono-num text-xs font-bold leading-none ${
                      heavyMismatch ? 'text-rose-300' : mismatch ? 'text-amber-300' : 'text-white'
                    }`}
                  >
                    {effOvr}
                  </span>
                  <span className="text-[9px] text-slate-300 mt-0.5">{slot.label}</span>
                  {mismatch && !sentOff && (
                    <span
                      title={`Asıl mevki: ${formatPositionTr(p.position)} (Normal OVL: ${p.overall}, Mevki dışı: -${penalty})`}
                      className={`absolute -top-1.5 -left-2 px-1 py-0.5 rounded font-mono-num text-[9px] font-bold leading-none border border-black ${
                        heavyMismatch ? 'bg-rose-600 text-white' : 'bg-amber-400 text-black'
                      }`}
                    >
                      -{penalty}
                    </span>
                  )}
                  {hasYellow && !sentOff && (
                    <span className="absolute -top-1 -right-1 w-2.5 h-3.5 rounded-[2px] bg-amber-400 border border-black" />
                  )}
                  {sentOff && (
                    <span className="absolute -top-1 -right-1 w-2.5 h-3.5 rounded-[2px] bg-rose-500 border border-black" />
                  )}
                </div>

                <div className="mt-1 flex flex-col items-center">
                  <button
                    type="button"
                    onClick={(e) => {
                      if (onSelectPlayer) {
                        e.stopPropagation();
                        onSelectPlayer(p);
                      }
                    }}
                    className="px-1.5 py-0.5 rounded bg-[#080d1a]/90 text-[10px] sm:text-[11px] font-semibold text-white max-w-[92px] truncate hover:text-emerald-300 cursor-pointer"
                  >
                    {p.name.split(' ').slice(-1)[0]}
                  </button>
                  <div className="flex items-center gap-1">
                    <span
                      className={`font-mono-num text-[9px] px-1 rounded bg-[#080d1a]/80 ${
                        cond >= 75 ? 'text-emerald-400' : cond >= 55 ? 'text-amber-400' : 'text-rose-400'
                      }`}
                    >
                      %{cond}
                    </span>
                    {mismatch && (
                      <span
                        className={`text-[8px] px-1 rounded bg-[#080d1a]/90 font-semibold ${
                          heavyMismatch ? 'text-rose-400' : 'text-amber-400'
                        }`}
                      >
                        {formatPositionTr(p.position)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right: Bench & Reserves (Drag source / drop target) */}
      <div className="lg:col-span-5 space-y-4">
        {activeSelection && players[activeSelection] && (
          <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-xs text-emerald-200 flex items-center justify-between">
            <span>
              Seçili: <strong>{players[activeSelection].name}</strong> — Değiştirmek için İlk 11&apos;den bir oyuncuya tıklayın veya sürükleyip bırakın.
            </span>
            <button
              type="button"
              onClick={() => setTapSelectedId(null)}
              className="text-white underline ml-2 shrink-0 cursor-pointer"
            >
              İptal
            </button>
          </div>
        )}

        <div className="rounded-2xl bg-[#0F172A] border border-white/10 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white">Yedek Kulübesi</span>
            <span className="text-[11px] text-slate-400">Sahaya sürükle veya tıkla</span>
          </div>
          <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
            {benchList.map((p) => {
              const isLocked = Boolean(lockedBenchIds?.has(p.id));
              const blocked = isBlocked(p.id);
              const isSel = activeSelection === p.id;
              const isDrop = dropTargetId === p.id && !blocked;
              return (
                <div
                  key={p.id}
                  draggable={!blocked}
                  onDragStart={(e) => handleDragStart(e, p.id)}
                  onDragOver={(e) => handleDragOver(e, p.id)}
                  onDragLeave={() => setDropTargetId(null)}
                  onDrop={(e) => handleDrop(e, p.id)}
                  onClick={() => !blocked && handleTap(p.id)}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs transition-colors ${
                    isLocked || blocked
                      ? 'bg-[#162033]/50 border-rose-500/25 text-slate-400 opacity-60 cursor-not-allowed'
                      : isDrop
                      ? 'bg-emerald-500/25 border-emerald-400 text-white cursor-grab'
                      : isSel
                      ? 'bg-emerald-600/25 border-emerald-500 text-white cursor-pointer'
                      : 'bg-[#162033] border-white/5 hover:border-white/20 text-slate-200 cursor-grab active:cursor-grabbing'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {isLocked ? (
                      <Lock className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    ) : (
                      <GripVertical className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    )}
                    <span className={`font-bold w-7 shrink-0 ${positionTextColor(p.position)}`}>
                      {formatPositionTr(p.position)}
                    </span>
                    <span className={`font-medium truncate ${isLocked ? 'text-slate-400 line-through' : 'text-white'}`}>
                      {p.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0 font-mono-num">
                    {isLocked ? (
                      <span className="text-[10px] font-sans font-semibold text-rose-400">
                        Oyundan Çıktı · Kilitli
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400">%{Math.round(p.condition)}</span>
                    )}
                    <span className={`font-bold ${isLocked ? 'text-slate-400' : 'text-emerald-400'}`}>
                      {p.overall}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {!isLiveMatch && reserveList.length > 0 && (
          <div className="rounded-2xl bg-[#0F172A] border border-white/10 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300">Kadro Dışı / Rezervler</span>
              <span className="text-[11px] text-slate-400">{reserveList.length} oyuncu</span>
            </div>
            <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
              {reserveList.map((p) => {
                const blocked = isBlocked(p.id);
                const isSel = activeSelection === p.id;
                return (
                  <div
                    key={p.id}
                    draggable={!blocked}
                    onDragStart={(e) => handleDragStart(e, p.id)}
                    onDragOver={(e) => handleDragOver(e, p.id)}
                    onDrop={(e) => handleDrop(e, p.id)}
                    onClick={() => !blocked && handleTap(p.id)}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs ${
                      blocked
                        ? 'bg-[#162033]/50 border-rose-500/20 opacity-55 cursor-not-allowed'
                        : isSel
                        ? 'bg-emerald-600/25 border-emerald-500 text-white cursor-pointer'
                        : 'bg-[#162033] border-white/5 hover:border-white/20 text-slate-200 cursor-grab'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <ArrowLeftRight className="w-3 h-3 text-slate-500 shrink-0" />
                      <span className={`font-bold w-7 shrink-0 ${positionTextColor(p.position)}`}>
                        {formatPositionTr(p.position)}
                      </span>
                      <span className="truncate">{p.name}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 font-mono-num">
                      {p.injuryWeeks > 0 ? (
                        <span className="text-[10px] text-rose-400">Sakat</span>
                      ) : p.suspendedMatches > 0 ? (
                        <span className="text-[10px] text-rose-400">Cezalı</span>
                      ) : (
                        <span className="text-[11px] text-slate-400">%{Math.round(p.condition)}</span>
                      )}
                      <span className="font-bold text-white">{p.overall}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
