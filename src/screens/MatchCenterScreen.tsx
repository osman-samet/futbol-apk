import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, FastForward, ArrowLeftRight, CheckCircle2, Trophy, X, Lock } from 'lucide-react';
import { DragDropLineupBoard } from '../components/DragDropLineupBoard';
import { FORMATIONS, getEffectiveOverall, getPositionFitPenalty } from '../data/formations';
import {
  commitLiveUserSubstitutions,
  createLiveMatchSession,
  finalizeMatchSession,
  LiveMatchSession,
  previewLiveUserSwap,
  stepMatchMinute,
} from '../engine/matchEngine';
import { computeStandings, getDueCupMatchForUser, resolveCupTieBreaker } from '../engine/seasonEngine';
import { CareerState, Fixture, ScreenId } from '../types/game';
import { ClubCrest } from '../components/ClubCrest';
import { MatchGoalScorers, getMatchResultLabel } from '../components/MatchGoalScorers';
import { formatPositionTr, getLeagueShortName } from '../utils/format';

interface MatchCenterScreenProps {
  state: CareerState;
  onCompleteWeek: (playedUserFixture: Fixture) => void;
  onNavigate: (screen: ScreenId) => void;
}

export const MatchCenterScreen: React.FC<MatchCenterScreenProps> = ({
  state,
  onCompleteWeek,
  onNavigate,
}) => {
  const isSeasonComplete = state.currentWeek > state.totalWeeks;
  const dueCupMatch = getDueCupMatchForUser(state);
  const leagueFixture = !isSeasonComplete
    ? state.fixtures.find(
        (f) =>
          f.week === state.currentWeek &&
          (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId)
      )
    : undefined;
  const fixture = dueCupMatch ?? leagueFixture;
  const isCupMatch = Boolean(fixture?.competition && fixture.competition !== 'league');

  const [session, setSession] = useState<LiveMatchSession | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState<number>(280);
  const [subModalOpen, setSubModalOpen] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    setSession(null);
    setIsPlaying(false);
    setSubModalOpen(false);
  }, [fixture?.id]);

  const homeClub = fixture ? state.clubs[fixture.homeClubId] : undefined;
  const awayClub = fixture ? state.clubs[fixture.awayClubId] : undefined;

  useEffect(() => {
    if (!isPlaying || !session || session.isFinished || !homeClub || !awayClub) {
      if (timerRef.current) window.clearInterval(timerRef.current);
      return;
    }

    timerRef.current = window.setInterval(() => {
      setSession((prev) => {
        if (!prev || prev.isFinished) return prev;
        return stepMatchMinute(prev, homeClub, awayClub, state.players, state.userClubId);
      });
    }, speedMs);

    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [isPlaying, speedMs, session?.isFinished, homeClub, awayClub, state.players, state.userClubId]);

  if (isSeasonComplete || !fixture || !homeClub || !awayClub) {
    return (
      <div className="rounded-2xl bg-[#0F172A] border border-white/10 p-8 text-center space-y-4">
        <Trophy className="w-10 h-10 text-emerald-400 mx-auto" />
        <h2 className="font-display text-2xl font-bold text-white">Bu Sezonun Maçları Tamamlandı</h2>
        <p className="text-sm text-slate-400">
          Ana ekrana dönerek yeni sezona geçiş yapabilir ve sezon sonu ödüllerini alabilirsiniz.
        </p>
        <button
          onClick={() => onNavigate('home')}
          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold cursor-pointer"
        >
          Ana Ekrana Dön
        </button>
      </div>
    );
  }

  const handleStartMatch = () => {
    const fresh = createLiveMatchSession(fixture, homeClub, awayClub, state.players);
    setSession(fresh);
    setIsPlaying(true);
  };

  const handleSimToEnd = () => {
    setIsPlaying(false);
    setSubModalOpen(false);
    let cur = session ?? createLiveMatchSession(fixture, homeClub, awayClub, state.players);
    cur = commitLiveUserSubstitutions(cur, state.players);
    while (!cur.isFinished) {
      cur = stepMatchMinute(cur, homeClub, awayClub, state.players, state.userClubId);
    }
    setSession(cur);
  };

  const handleFinalizeWeek = () => {
    if (!session || !session.isFinished) return;
    let finalized = finalizeMatchSession(session, fixture, state.players);
    if (isCupMatch) {
      finalized = resolveCupTieBreaker(finalized, state.clubs);
    }
    onCompleteWeek(finalized);
  };

  const isUserHome = homeClub.id === state.userClubId;
  const userLineup = session
    ? isUserHome
      ? session.homeLineup
      : session.awayLineup
    : state.clubs[state.userClubId].startingXIIds;
  const userBench = session
    ? isUserHome
      ? session.homeBench
      : session.awayBench
    : state.clubs[state.userClubId].benchIds;
  const userSubsUsed = session ? (isUserHome ? session.homeSubsUsed : session.awaySubsUsed) : 0;
  const userClub = state.clubs[state.userClubId];

  const handleLiveBoardSwap = (playerAId: string, playerBId: string) => {
    if (!session || session.isFinished) return;
    setSession(previewLiveUserSwap(session, state.userClubId, playerAId, playerBId));
  };

  const handleLiveMentality = (val: number) => {
    if (!session || session.isFinished) return;
    setSession({
      ...session,
      homeTactics: isUserHome
        ? { ...session.homeTactics, attackingMentality: val }
        : session.homeTactics,
      awayTactics: !isUserHome
        ? { ...session.awayTactics, attackingMentality: val }
        : session.awayTactics,
    });
  };

  const activeUserTac = session
    ? isUserHome
      ? session.homeTactics
      : session.awayTactics
    : userClub.tactics;

  const rawFinalized =
    session && session.isFinished ? finalizeMatchSession(session, fixture, state.players) : null;
  const finalizedPreview = rawFinalized && isCupMatch ? resolveCupTieBreaker(rawFinalized, state.clubs) : rawFinalized;
  const motmPlayer = finalizedPreview?.manOfTheMatchId
    ? state.players[finalizedPreview.manOfTheMatchId]
    : undefined;

  const homeStandings = computeStandings(state.clubs, state.fixtures, homeClub.leagueId);
  const awayStandings =
    homeClub.leagueId === awayClub.leagueId
      ? homeStandings
      : computeStandings(state.clubs, state.fixtures, awayClub.leagueId);
  const homeRank = Math.max(1, homeStandings.findIndex((r) => r.clubId === homeClub.id) + 1);
  const awayRank = Math.max(1, awayStandings.findIndex((r) => r.clubId === awayClub.id) + 1);

  const curHomeGoals = session ? session.homeGoals : 0;
  const curAwayGoals = session ? session.awayGoals : 0;
  const resultInfo = session
    ? getMatchResultLabel(
        homeClub,
        awayClub,
        curHomeGoals,
        curAwayGoals,
        finalizedPreview?.penaltiesWinnerClubId,
        finalizedPreview?.penaltyScore
      )
    : null;

  return (
    <div className="space-y-6">
      {/* Scoreboard Header */}
      <div className="rounded-2xl bg-[#0F172A] border border-white/10 p-5 sm:p-6">
        <div className="flex items-center justify-between text-xs text-slate-400 mb-5">
          {isCupMatch ? (
            <span
              className={
                fixture.competition === 'champions_league'
                  ? 'text-sky-300 font-semibold'
                  : 'text-amber-300 font-semibold'
              }
            >
              {fixture.cupRoundLabel || 'Kupa Maçı'} · {homeClub.stadium}
            </span>
          ) : (
            <span>
              <span className="text-rose-300 font-medium">{getLeagueShortName(fixture.leagueId)}</span> · {fixture.week}. Hafta · {homeClub.stadium}
            </span>
          )}
          <span className="font-mono-num font-semibold text-slate-200">
            {!session
              ? isCupMatch
                ? fixture.cupRoundLabel || 'Kupa Maçı'
                : 'Maç Öncesi'
              : session.isFinished
              ? 'Maç sonu'
              : `${session.minute}'`}
          </span>
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6 max-w-3xl mx-auto">
          <div className="flex flex-col items-center text-center gap-1.5 min-w-0">
            <ClubCrest club={homeClub} size={52} />
            <div
              className={`font-display text-base sm:text-xl font-bold truncate max-w-full ${
                resultInfo?.winnerSide === 'home'
                  ? 'text-emerald-400'
                  : resultInfo?.winnerSide === 'away'
                  ? 'text-slate-400'
                  : 'text-white'
              }`}
            >
              {homeClub.name}
            </div>
            <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-white/5 text-[11px] font-mono-num text-slate-300">
              <span>— {homeRank}.</span>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center px-2">
            <div className="flex items-center gap-3 sm:gap-5 font-mono-num text-4xl sm:text-5xl font-extrabold tracking-tight">
              <span
                className={
                  resultInfo?.winnerSide === 'home'
                    ? 'text-emerald-400'
                    : resultInfo?.winnerSide === 'away'
                    ? 'text-slate-400'
                    : 'text-white'
                }
              >
                {curHomeGoals}
              </span>
              <span className="text-slate-500 text-2xl sm:text-3xl">-</span>
              <span
                className={
                  resultInfo?.winnerSide === 'away'
                    ? 'text-emerald-400'
                    : resultInfo?.winnerSide === 'home'
                    ? 'text-slate-400'
                    : 'text-white'
                }
              >
                {curAwayGoals}
              </span>
            </div>

            {session && resultInfo && (
              <div
                className={`mt-2 text-xs font-semibold text-center ${
                  !session.isFinished
                    ? 'font-mono-num text-emerald-400'
                    : resultInfo.winnerSide === 'draw'
                    ? 'text-slate-300'
                    : 'text-emerald-400'
                }`}
              >
                {session.isFinished ? resultInfo.label : `${session.minute}'`}
              </div>
            )}
          </div>

          <div className="flex flex-col items-center text-center gap-1.5 min-w-0">
            <ClubCrest club={awayClub} size={52} />
            <div
              className={`font-display text-base sm:text-xl font-bold truncate max-w-full ${
                resultInfo?.winnerSide === 'away'
                  ? 'text-emerald-400'
                  : resultInfo?.winnerSide === 'home'
                  ? 'text-slate-400'
                  : 'text-white'
              }`}
            >
              {awayClub.name}
            </div>
            <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-white/5 text-[11px] font-mono-num text-slate-300">
              <span>— {awayRank}.</span>
            </div>
          </div>
        </div>

        {session && (
          <MatchGoalScorers
            events={session.events}
            homeClubId={homeClub.id}
            awayClubId={awayClub.id}
            players={state.players}
          />
        )}

        {/* Playback Controls */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 mt-6 pt-5 border-t border-white/10">
          {!session && (
            <>
              <button
                onClick={handleStartMatch}
                disabled={state.isSacked}
                className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Maçı Başlat (Canlı Simülasyon)</span>
              </button>
              <button
                onClick={handleSimToEnd}
                disabled={state.isSacked}
                className="px-4 py-3 rounded-xl bg-[#162033] hover:bg-slate-800 border border-white/10 text-slate-200 text-sm font-medium flex items-center gap-2 cursor-pointer"
              >
                <FastForward className="w-4 h-4" />
                <span>Hızlı Simüle Et</span>
              </button>
            </>
          )}

          {session && !session.isFinished && (
            <>
              <button
                onClick={() => {
                  setSession((prev) => (prev ? commitLiveUserSubstitutions(prev, state.players) : prev));
                  setIsPlaying((p) => !p);
                }}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                <span>{isPlaying ? 'Duraklat' : 'Devam Et'}</span>
              </button>

              <button
                onClick={() => {
                  setIsPlaying(false);
                  setSubModalOpen(true);
                }}
                className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>Oyuncu Değiştir (İlk 11 Sahası · {5 - userSubsUsed} Hak)</span>
              </button>

              <div className="flex items-center gap-1 p-1 bg-[#080d1a] rounded-xl border border-white/10">
                {[
                  { label: '1x', ms: 420 },
                  { label: '2x', ms: 200 },
                  { label: '4x', ms: 85 },
                ].map((spd) => (
                  <button
                    key={spd.label}
                    onClick={() => setSpeedMs(spd.ms)}
                    className={`px-3 py-1.5 rounded-lg font-mono-num text-xs font-bold cursor-pointer ${
                      speedMs === spd.ms ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {spd.label}
                  </button>
                ))}
              </div>
              <button
                onClick={handleSimToEnd}
                className="px-4 py-2.5 rounded-xl bg-[#162033] hover:bg-slate-800 border border-white/10 text-slate-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <FastForward className="w-3.5 h-3.5" />
                <span>Maçı Bitir</span>
              </button>
            </>
          )}

          {session && session.isFinished && (
            <button
              onClick={handleFinalizeWeek}
              className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isCupMatch ? 'Kupa Maçını Kaydet ve İlerle' : 'Haftayı Kaydet ve İlerle'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Live Drag & Drop İlk 11 Substitution Modal */}
      {session && !session.isFinished && subModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto"
          onClick={() => setSubModalOpen(false)}
        >
          <div
            className="w-full max-w-5xl rounded-2xl bg-[#0B1222] border border-white/15 p-5 sm:p-6 space-y-4 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">
                  Canlı Oyuncu Değişikliği — İlk 11 Sahası
                </h2>
                <p className="text-xs text-slate-400">
                  Değişiklikleri serbestçe yapabilirsiniz. &ldquo;Maça Devam Et&rdquo; dedikten sonra çıkan oyuncular kilitlenir ve tekrar oyuna alınamaz.
                </p>
              </div>
              <button
                onClick={() => {
                  setSession((prev) => (prev ? commitLiveUserSubstitutions(prev, state.players) : prev));
                  setSubModalOpen(false);
                  setIsPlaying(true);
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Maça Devam Et</span>
              </button>
              <button
                onClick={() => setSubModalOpen(false)}
                aria-label="Kapat"
                className="p-2 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <DragDropLineupBoard
              formation={activeUserTac.formation}
              startingXIIds={userLineup}
              benchIds={userBench}
              players={state.players}
              liveStamina={session.stamina}
              redCards={session.redCards}
              yellowCards={session.yellowCards}
              lockedBenchIds={session.subbedOutIds}
              subsRemaining={5 - userSubsUsed}
              isLiveMatch={true}
              onSwapPlayers={handleLiveBoardSwap}
            />
          </div>
        </div>
      )}

      {/* Pre-Match Lineups vs Live Match Grid */}
      {!session ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[homeClub, awayClub].map((c) => (
            <div key={c.id} className="rounded-2xl bg-[#0F172A] border border-white/10 p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2.5">
                  <ClubCrest club={c} size={28} />
                  <span className="font-display text-lg font-bold text-white">{c.name} İlk 11</span>
                </div>
                <span className="font-mono-num text-xs text-emerald-400">{c.tactics.formation}</span>
              </div>
              <div className="divide-y divide-white/5 text-xs">
                {c.startingXIIds.map((pid) => {
                  const p = state.players[pid];
                  if (!p) return null;
                  return (
                    <div key={pid} className="py-2 flex items-center justify-between">
                      <div>
                        <span className="font-mono-num text-slate-400 mr-2">{formatPositionTr(p.position)}</span>
                        <span className="text-white font-medium">{p.name}</span>
                      </div>
                      <span className="font-mono-num font-bold text-emerald-400">{p.overall}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Live Stats + Minute-by-Minute Commentary */}
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-2xl bg-[#0F172A] border border-white/10 p-5 space-y-3">
              <h2 className="font-display text-xl font-bold text-white">Maç İstatistikleri</h2>
              {[
                {
                  label: 'Topla Oynama',
                  h: `%${session.stats.homePossession}`,
                  a: `%${session.stats.awayPossession}`,
                  hPct: session.stats.homePossession,
                },
                {
                  label: 'Toplam Şut (İsabetli)',
                  h: `${session.stats.homeShots} (${session.stats.homeShotsOnTarget})`,
                  a: `${session.stats.awayShots} (${session.stats.awayShotsOnTarget})`,
                  hPct:
                    session.stats.homeShots + session.stats.awayShots === 0
                      ? 50
                      : (session.stats.homeShots / (session.stats.homeShots + session.stats.awayShots)) * 100,
                },
                {
                  label: 'Gol Beklentisi (xG)',
                  h: session.stats.homeXG.toFixed(2),
                  a: session.stats.awayXG.toFixed(2),
                  hPct:
                    session.stats.homeXG + session.stats.awayXG === 0
                      ? 50
                      : (session.stats.homeXG / (session.stats.homeXG + session.stats.awayXG)) * 100,
                },
                {
                  label: 'Kornerler',
                  h: String(session.stats.homeCorners),
                  a: String(session.stats.awayCorners),
                  hPct:
                    session.stats.homeCorners + session.stats.awayCorners === 0
                      ? 50
                      : (session.stats.homeCorners / (session.stats.homeCorners + session.stats.awayCorners)) * 100,
                },
                {
                  label: 'Fauller · Sarı / Kırmızı',
                  h: `${session.stats.homeFouls} · ${session.stats.homeYellowCards}/${session.stats.homeRedCards}`,
                  a: `${session.stats.awayFouls} · ${session.stats.awayYellowCards}/${session.stats.awayRedCards}`,
                  hPct: 50,
                },
              ].map((stat) => (
                <div key={stat.label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-mono-num font-bold text-white">{stat.h}</span>
                    <span className="text-slate-400">{stat.label}</span>
                    <span className="font-mono-num font-bold text-white">{stat.a}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden flex">
                    <div className="h-full bg-emerald-500 transition-all" style={{ width: `${stat.hPct}%` }} />
                    <div className="h-full bg-sky-500 transition-all" style={{ width: `${100 - stat.hPct}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-2xl bg-[#0F172A] border border-white/10 p-5 space-y-3">
              <h2 className="font-display text-xl font-bold text-white">Dakika Dakika Maç Anlatımı</h2>
              <div className="max-h-80 overflow-y-auto divide-y divide-white/5 pr-1">
                {[...session.events].reverse().map((ev) => (
                  <div
                    key={ev.id}
                    className={`py-2.5 flex items-start gap-3 text-xs ${
                      ev.type === 'goal'
                        ? 'text-emerald-300 font-semibold'
                        : ev.type === 'red_card'
                        ? 'text-rose-300 font-semibold'
                        : ev.type === 'yellow_card'
                        ? 'text-amber-300'
                        : 'text-slate-300'
                    }`}
                  >
                    <span className="font-mono-num font-bold text-slate-400 w-8 shrink-0">
                      {ev.minute}&apos;
                    </span>
                    <span>{ev.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Live Tactical Adjustment + Open Pitch Substitutions OR Post-Match Ratings */}
          <div className="lg:col-span-5 space-y-6">
            {!session.isFinished ? (
              <>
                <div className="rounded-2xl bg-[#0F172A] border border-white/10 p-5 space-y-3">
                  <div className="text-sm font-semibold text-white">Anlık Oyun Anlayışı</div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {['Çok Def.', 'Savunma', 'Dengeli', 'Hücum', 'Tam Hüc.'].map((lbl, i) => (
                      <button
                        key={lbl}
                        onClick={() => handleLiveMentality(i + 1)}
                        className={`py-2 px-1 rounded-lg text-[11px] font-medium cursor-pointer ${
                          activeUserTac.attackingMentality === i + 1
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[#162033] text-slate-400 hover:text-white'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl bg-[#0F172A] border border-white/10 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-white">İlk 11 ve Yedekler</span>
                    <button
                      onClick={() => {
                        setIsPlaying(false);
                        setSubModalOpen(true);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      Sahada Sürükle & Değiştir
                    </button>
                  </div>
                  <div className="space-y-1 max-h-64 overflow-y-auto">
                    {userLineup.map((pid, idx) => {
                      const p = state.players[pid];
                      if (!p) return null;
                      const slot = FORMATIONS[activeUserTac.formation][idx];
                      const effOvr = slot ? getEffectiveOverall(p, slot.role, slot.label) : p.overall;
                      const penalty = slot ? getPositionFitPenalty(p, slot.role, slot.label) : 0;
                      const cond = Math.round(session.stamina[pid] ?? p.condition);
                      const sentOff = session.redCards.has(pid);
                      return (
                        <div
                          key={pid}
                          className="flex items-center justify-between py-1.5 px-2.5 rounded-lg bg-[#162033] text-xs"
                        >
                          <div className="min-w-0 flex items-center gap-1.5">
                            <span className="font-mono-num text-slate-400">{formatPositionTr(p.position)}</span>
                            <span className="text-white font-medium truncate">{p.name}</span>
                            {penalty > 0 && (
                              <span className="font-mono-num text-[10px] text-amber-400 font-semibold shrink-0">
                                {effOvr} (-{penalty})
                              </span>
                            )}
                          </div>
                          <span
                            className={`font-mono-num text-[11px] shrink-0 ${
                              sentOff
                                ? 'text-rose-400'
                                : cond >= 75
                                ? 'text-emerald-400'
                                : cond >= 55
                                ? 'text-amber-400'
                                : 'text-rose-400'
                            }`}
                          >
                            {sentOff ? 'Kırmızı' : `%${cond}`}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  {session.subbedOutIds.size > 0 && (
                    <div className="pt-2 border-t border-white/10 space-y-1">
                      <div className="text-[11px] text-slate-400 font-medium">
                        Oyundan Çıkanlar (Yedekte Kilitli)
                      </div>
                      {userBench
                        .filter((pid) => session.subbedOutIds.has(pid))
                        .map((pid) => {
                          const p = state.players[pid];
                          if (!p) return null;
                          return (
                            <div
                              key={pid}
                              className="flex items-center justify-between py-1 px-2.5 rounded-lg bg-[#162033]/50 border border-rose-500/20 text-[11px] text-slate-400 opacity-75"
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                <Lock className="w-3 h-3 text-rose-400 shrink-0" />
                                <span className="line-through truncate">{p.name}</span>
                              </div>
                              <span className="text-rose-400 font-medium shrink-0">Kilitli</span>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </div>
              </>
            ) : (
              finalizedPreview && (
                <div className="rounded-2xl bg-[#0F172A] border border-white/10 p-5 space-y-4">
                  <div>
                    <h2 className="font-display text-xl font-bold text-white">Maç Sonu Değerlendirmesi</h2>
                    {motmPlayer && (
                      <div className="mt-2 p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs">
                        <div className="text-emerald-300 font-semibold">Maçın Oyuncusu (MOTM)</div>
                        <div className="text-sm font-bold text-white mt-0.5">
                          {motmPlayer.name} ({finalizedPreview.playerRatings?.[0]?.rating.toFixed(1)} Puan)
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5 max-h-72 overflow-y-auto">
                    {finalizedPreview.playerRatings?.slice(0, 12).map((pr) => (
                      <div
                        key={pr.playerId}
                        className="flex items-center justify-between py-1.5 px-3 rounded-lg bg-[#162033] text-xs"
                      >
                        <div className="min-w-0">
                          <span className="text-white font-medium">{pr.name}</span>
                          <span className="text-[11px] text-slate-400 ml-2">
                            {state.clubs[pr.clubId]?.shortName}
                            {pr.goals > 0 ? ` · ${pr.goals}G` : ''}
                            {pr.assists > 0 ? ` · ${pr.assists}A` : ''}
                          </span>
                        </div>
                        <span
                          className={`font-mono-num font-bold ${
                            pr.rating >= 7.5 ? 'text-emerald-400' : pr.rating >= 6.5 ? 'text-white' : 'text-amber-400'
                          }`}
                        >
                          {pr.rating.toFixed(1)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
};
