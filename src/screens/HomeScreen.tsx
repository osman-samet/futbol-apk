import React, { useMemo, useState } from 'react';
import {
  Play,
  Users,
  Shield,
  ArrowRightLeft,
  Newspaper,
  Wallet,
  Award,
  Briefcase,
  Trophy,
  Dumbbell,
  Target,
  Sparkles,
  ChevronRight,
} from 'lucide-react';
import { CareerState, LeagueStandingRow, Player, ScreenId } from '../types/game';
import { ClubCrest } from '../components/ClubCrest';
import { formatMoney, formatPositionTr, getLeagueName, getLeagueShortName } from '../utils/format';
import { calculateTeamStrength } from '../engine/matchEngine';
import { getDueCupMatchForUser } from '../engine/seasonEngine';

type HomeLeaderTab = 'goals' | 'assists' | 'cleanSheets';

interface HomeScreenProps {
  state: CareerState;
  standings: LeagueStandingRow[];
  onNavigate: (screen: ScreenId) => void;
  onOpenIncomingOffers: () => void;
  onStartNextSeason: () => void;
  onAcceptManagerOffer: (offerId: string) => void;
  onSelectPlayer: (player: Player) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  state,
  standings,
  onNavigate,
  onOpenIncomingOffers,
  onStartNextSeason,
  onAcceptManagerOffer,
  onSelectPlayer,
}) => {
  const [leaderTab, setLeaderTab] = useState<HomeLeaderTab>('goals');
  const club = state.clubs[state.userClubId];
  const myRank = standings.findIndex((r) => r.clubId === club.id) + 1;
  const myStanding = standings[myRank - 1];
  const strength = calculateTeamStrength(club, state.players);

  const isSeasonComplete = state.currentWeek > state.totalWeeks;
  const dueCupMatch = getDueCupMatchForUser(state);
  const leagueFixture = !isSeasonComplete
    ? state.fixtures.find(
        (f) => f.week === state.currentWeek && (f.homeClubId === club.id || f.awayClubId === club.id)
      )
    : undefined;
  const nextFixture = dueCupMatch ?? leagueFixture;
  const isCupNext = Boolean(dueCupMatch);

  const oppClub = nextFixture
    ? state.clubs[nextFixture.homeClubId === club.id ? nextFixture.awayClubId : nextFixture.homeClubId]
    : undefined;

  const unreadNews = state.news.slice(0, 4);
  const myPlayers = Object.values(state.players).filter((p) => p.clubId === club.id);
  const injuredCount = myPlayers.filter((p) => p.injuryWeeks > 0).length;
  const suspendedCount = myPlayers.filter((p) => p.suspendedMatches > 0).length;
  const activeIncomingOffers = (state.incomingOffers ?? []).filter(
    (o) => state.players[o.playerId]?.clubId === club.id && state.clubs[o.buyingClubId]
  );
  const managerJobOffers = (state.managerJobOffers ?? []).filter((o) => state.clubs[o.clubId]);
  const allTrophies = state.trophies ?? [];
  const clubTrophies = allTrophies.filter((t) => t.clubId === club.id);
  const careerTrophies = allTrophies.filter(
    (t) => t.wonByUser || (t.wonByUser === undefined && t.clubId === club.id)
  );
  const activeTrainingProgram = state.activeTrainingProgram ?? null;
  const isUclNext = dueCupMatch?.competition === 'champions_league';

  const leaguePlayers = useMemo(() => {
    return Object.values(state.players).filter((p) => {
      if (!p.clubId) return false;
      return state.clubs[p.clubId]?.leagueId === state.leagueId;
    });
  }, [state.players, state.clubs, state.leagueId]);

  const topScorers = useMemo(() => {
    return [...leaguePlayers]
      .sort((a, b) => b.goals - a.goals || b.assists - a.assists || b.overall - a.overall)
      .slice(0, 10);
  }, [leaguePlayers]);

  const topAssisters = useMemo(() => {
    return [...leaguePlayers]
      .sort((a, b) => b.assists - a.assists || b.goals - a.goals || b.overall - a.overall)
      .slice(0, 10);
  }, [leaguePlayers]);

  const topCleanSheetKeepers = useMemo(() => {
    return leaguePlayers
      .filter((p) => p.position === 'GK')
      .sort(
        (a, b) =>
          b.cleanSheets - a.cleanSheets || b.appearances - a.appearances || b.overall - a.overall
      )
      .slice(0, 10);
  }, [leaguePlayers]);

  const activeLeaders =
    leaderTab === 'goals'
      ? topScorers
      : leaderTab === 'assists'
      ? topAssisters
      : topCleanSheetKeepers;

  return (
    <div className="space-y-6">
      {/* Sacked Banner */}
      {state.isSacked && (
        <div className="p-5 rounded-2xl bg-rose-500/15 border border-rose-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-rose-200">Yönetim Kurulu Görevden Aldı</h2>
            <p className="text-sm text-rose-100/80 mt-1">
              Alınan sonuçlar beklentilerin altında kaldı. Yeni bir kulüple temiz bir başlangıç yapabilirsiniz.
            </p>
          </div>
          <button
            onClick={() => onNavigate('club-select')}
            className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Yeni Kulüp Seç
          </button>
        </div>
      )}

      {/* Incoming Transfer Offers Banner */}
      {!state.isSacked && activeIncomingOffers.length > 0 && (
        <div className="p-4 rounded-2xl bg-[#0F172A] border border-amber-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <ClubCrest club={state.clubs[activeIncomingOffers[0].buyingClubId]} size={40} />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-amber-300">
                {activeIncomingOffers.length} Resmi Transfer Teklifi Bekliyor
              </div>
              <div className="text-sm font-medium text-white truncate">
                {state.clubs[activeIncomingOffers[0].buyingClubId].name},{' '}
                {state.players[activeIncomingOffers[0].playerId].name} için{' '}
                <span className="font-mono-num text-emerald-400 font-bold">
                  {formatMoney(activeIncomingOffers[0].offeredFee)}
                </span>{' '}
                teklif etti.
              </div>
            </div>
          </div>
          <button
            onClick={onOpenIncomingOffers}
            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Teklifleri İncele
          </button>
        </div>
      )}

      {/* Hero Next Match / Season Complete Banner */}
      <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-[#0F172A]">
        <img
          src="/src/assets/images/tactical_war_room_1797107052619.jpg"
          alt="Teknik Direktör Masası"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-30"
        />
        <div className="relative bg-gradient-to-r from-[#080d1a]/95 via-[#080d1a]/85 to-[#080d1a]/60 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-center gap-4 min-w-0">
            <ClubCrest club={club} size={64} />
            <div className="min-w-0">
              <div className="text-xs text-emerald-400 font-medium">
                {state.seasonLabel} {getLeagueName(state.leagueId)} · {isSeasonComplete ? 'Sezon Tamamlandı' : `${state.currentWeek}. Hafta`}
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight truncate">
                {club.name}
              </h1>
              <div className="text-xs text-slate-300 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>Menajer: {state.managerName}</span>
                <span aria-hidden="true">·</span>
                <span>{club.stadium}</span>
                <span aria-hidden="true">·</span>
                <span>Hedef: {club.seasonObjective}</span>
                <span aria-hidden="true">·</span>
                <span className="text-amber-300 font-semibold">
                  Kariyer: {careerTrophies.length} Kupa · Takım: {clubTrophies.length} Kupa
                </span>
              </div>
            </div>
          </div>

          {/* Primary Match / Next Season CTA */}
          {!isSeasonComplete && nextFixture && oppClub ? (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 bg-[#0F172A]/90 border border-white/10 rounded-xl p-4 shrink-0">
              <div className="flex items-center gap-3">
                <ClubCrest club={oppClub} size={40} />
                <div>
                  <div
                    className={`text-[11px] font-semibold ${
                      isCupNext ? (isUclNext ? 'text-sky-300' : 'text-amber-300') : 'text-slate-400'
                    }`}
                  >
                    {isCupNext
                      ? nextFixture.cupRoundLabel
                      : nextFixture.homeClubId === club.id
                      ? 'İç Saha Maçı'
                      : 'Deplasman Maçı'}
                  </div>
                  <div className="font-semibold text-white text-sm">{oppClub.name}</div>
                  <div className="text-[11px] text-slate-400">
                    {isCupNext ? 'Tek Maç Eleme' : `${state.currentWeek}. Hafta`} ·{' '}
                    {nextFixture.homeClubId === club.id ? club.stadium : oppClub.stadium}
                  </div>
                </div>
              </div>
              <button
                onClick={() => onNavigate('match-center')}
                disabled={state.isSacked}
                className={`px-5 py-3 rounded-xl text-white text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors disabled:opacity-50 ${
                  isCupNext
                    ? isUclNext
                      ? 'bg-sky-600 hover:bg-sky-500'
                      : 'bg-amber-600 hover:bg-amber-500'
                    : 'bg-emerald-600 hover:bg-emerald-500'
                }`}
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{isCupNext ? nextFixture.cupRoundLabel || 'Kupa Maçına Çık' : 'Maç Merkezine Git'}</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center gap-4 bg-[#0F172A]/90 border border-emerald-500/30 rounded-xl p-4 shrink-0">
              <div>
                <div className="text-xs text-emerald-400 font-semibold">{state.totalWeeks}. Hafta Tamamlandı</div>
                <div className="text-sm font-bold text-white">
                  Ligi {myRank}. sırada ({myStanding?.points ?? 0} P) bitirdiniz
                </div>
              </div>
              <button
                onClick={onStartNextSeason}
                className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Award className="w-4 h-4" />
                <span>Mevcut Kulüple Devam Et</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Year-End Manager Job Offers from Other Clubs */}
      {(isSeasonComplete || state.isSacked) && managerJobOffers.length > 0 && (
        <div className="rounded-2xl bg-[#0F172A] border border-emerald-500/35 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div className="flex items-center gap-2.5">
              <Briefcase className="w-5 h-5 text-emerald-400" />
              <div>
                <h2 className="font-display text-2xl font-bold text-white">
                  Diğer Takımlardan Teknik Direktörlük Teklifleri
                </h2>
                <p className="text-xs text-slate-400">
                  Sezon başarınıza göre Türkiye ve Avrupa liglerinden kulüpler yeni sezonda takımın başına geçmenizi istiyor.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {managerJobOffers.map((offer) => {
              const targetClub = state.clubs[offer.clubId];
              return (
                <div
                  key={offer.id}
                  className="rounded-xl bg-[#080d1a] border border-white/10 p-4 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-3">
                      <ClubCrest club={targetClub} size={42} />
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-emerald-400">
                          {offer.prestigeLabel}
                        </div>
                        <div className="font-display text-xl font-bold text-white truncate">
                          {targetClub.name}
                        </div>
                      </div>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{offer.reason}</p>
                    <div className="text-xs text-slate-400 space-y-1 pt-1 border-t border-white/5">
                      <div>
                        Transfer Bütçesi:{' '}
                        <span className="font-mono-num font-bold text-emerald-400">
                          {formatMoney(offer.offeredTransferBudget)}
                        </span>
                      </div>
                      <div>
                        Hedef: <span className="text-white">{offer.seasonObjective}</span>
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => onAcceptManagerOffer(offer.id)}
                    className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Trophy className="w-3.5 h-3.5" />
                    <span>Teklifi Kabul Et ve Takıma Geç</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4 Key KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('standings')}
          className="p-4 rounded-xl bg-[#0F172A] border border-white/10 hover:border-emerald-500/45 text-left transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Lig Sıralaması</span>
            <span className="inline-flex items-center gap-0.5 text-[11px] text-emerald-400 opacity-85 group-hover:opacity-100">
              Puan Durumu
              <ChevronRight className="w-3 h-3" />
            </span>
          </div>
          <div className="flex items-baseline justify-between mt-1">
            <span className="font-mono-num text-2xl font-bold text-white">{myRank}.</span>
            <span className="font-mono-num text-xs text-emerald-400">{myStanding?.points ?? 0} Puan</span>
          </div>
          <div className="flex items-center gap-1 mt-2">
            <span className="text-[11px] text-slate-400 mr-1">Form:</span>
            {myStanding && myStanding.form.length > 0 ? (
              myStanding.form.map((f, i) => (
                <span
                  key={i}
                  className={`font-mono-num text-[11px] font-bold px-1.5 py-0.5 rounded ${
                    f === 'G'
                      ? 'bg-emerald-500/20 text-emerald-400'
                      : f === 'B'
                      ? 'bg-amber-500/20 text-amber-400'
                      : 'bg-rose-500/20 text-rose-400'
                  }`}
                >
                  {f}
                </span>
              ))
            ) : (
              <span className="text-[11px] text-slate-500">Henüz maç yok</span>
            )}
          </div>
        </button>

        <div className="p-4 rounded-xl bg-[#0F172A] border border-white/10">
          <div className="text-xs text-slate-400">Takım Gücü (İlk 11)</div>
          <div className="flex items-baseline justify-between mt-1">
            <span className="font-mono-num text-2xl font-bold text-white">{strength.overall}</span>
            <span className="text-xs text-slate-400">{club.tactics.formation}</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-2 flex gap-2 font-mono-num">
            <span>HÜC {strength.attack}</span>
            <span>·</span>
            <span>ORT {strength.midfield}</span>
            <span>·</span>
            <span>SAV {strength.defense}</span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#0F172A] border border-white/10">
          <div className="text-xs text-slate-400">Transfer Bütçesi</div>
          <div className="font-mono-num text-2xl font-bold text-emerald-400 mt-1">
            {formatMoney(club.transferBudget)}
          </div>
          <div className="text-[11px] text-slate-400 mt-2">
            Kasa: <span className="font-mono-num text-slate-200">{formatMoney(club.balance)}</span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#0F172A] border border-white/10">
          <div className="text-xs text-slate-400">Yönetim & Taraftar</div>
          <div className="flex items-baseline gap-4 mt-1">
            <div>
              <span className="font-mono-num text-2xl font-bold text-white">%{club.boardConfidence}</span>
              <span className="text-[11px] text-slate-400 ml-1">Yön.</span>
            </div>
            <div>
              <span className="font-mono-num text-xl font-bold text-sky-400">%{club.fanSatisfaction}</span>
              <span className="text-[11px] text-slate-400 ml-1">Tar.</span>
            </div>
          </div>
          <div className="text-[11px] text-slate-400 mt-2">
            Sakat: {injuredCount} · Cezalı: {suspendedCount}
          </div>
        </div>
      </div>

      {/* Quick Actions + News + Mini Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Quick Modules + Latest News */}
        <div className="lg:col-span-7 space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <button
              onClick={() => onNavigate('squad')}
              className="p-4 rounded-xl bg-[#0F172A] border border-white/10 hover:border-emerald-500/40 text-left transition-colors cursor-pointer"
            >
              <Users className="w-5 h-5 text-emerald-400 mb-2" />
              <div className="text-sm font-semibold text-white">Kadro</div>
              <div className="text-xs text-slate-400">{myPlayers.length} oyuncu</div>
            </button>
            <button
              onClick={() => onNavigate('tactics')}
              className="p-4 rounded-xl bg-[#0F172A] border border-white/10 hover:border-emerald-500/40 text-left transition-colors cursor-pointer"
            >
              <Shield className="w-5 h-5 text-sky-400 mb-2" />
              <div className="text-sm font-semibold text-white">Taktikler</div>
              <div className="text-xs text-slate-400">{club.tactics.formation}</div>
            </button>
            <button
              onClick={() => onNavigate('training')}
              className="p-4 rounded-xl bg-[#0F172A] border border-white/10 hover:border-emerald-500/40 text-left transition-colors cursor-pointer"
            >
              <Dumbbell className="w-5 h-5 text-emerald-300 mb-2" />
              <div className="text-sm font-semibold text-white">Antrenman</div>
              <div className="text-xs text-slate-400">
                {activeTrainingProgram
                  ? `${activeTrainingProgram.remainingMatches}/${activeTrainingProgram.totalMatches} maç kaldı`
                  : 'Program hazır'}
              </div>
            </button>
            <button
              onClick={() =>
                activeIncomingOffers.length > 0 ? onOpenIncomingOffers() : onNavigate('transfers')
              }
              className="p-4 rounded-xl bg-[#0F172A] border border-white/10 hover:border-emerald-500/40 text-left transition-colors cursor-pointer"
            >
              <ArrowRightLeft className="w-5 h-5 text-amber-400 mb-2" />
              <div className="text-sm font-semibold text-white">Transfer</div>
              <div className="text-xs text-slate-400">
                {activeIncomingOffers.length > 0 ? (
                  <span className="text-amber-300 font-medium">
                    {activeIncomingOffers.length} teklif
                  </span>
                ) : (
                  'Pazar açık'
                )}
              </div>
            </button>
            <button
              onClick={() => onNavigate('finances')}
              className="p-4 rounded-xl bg-[#0F172A] border border-white/10 hover:border-emerald-500/40 text-left transition-colors cursor-pointer col-span-2 sm:col-span-1"
            >
              <Wallet className="w-5 h-5 text-purple-400 mb-2" />
              <div className="text-sm font-semibold text-white">Finans</div>
              <div className="text-xs text-slate-400">Bütçe & kayıt</div>
            </button>
          </div>

          <div className="rounded-2xl bg-[#0F172A] border border-white/10 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Newspaper className="w-4 h-4 text-emerald-400" />
                <h2 className="font-display text-xl font-bold text-white">Kulüp Haberleri</h2>
              </div>
              <button
                onClick={() => onNavigate('news')}
                className="text-xs text-emerald-400 hover:underline cursor-pointer"
              >
                Tümünü Gör
              </button>
            </div>
            <div className="divide-y divide-white/5">
              {unreadNews.map((item) => (
                <div key={item.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="text-xs text-slate-400">
                    {item.category} · {item.week}. Hafta
                  </div>
                  <div className="text-sm font-semibold text-white mt-0.5">{item.title}</div>
                  <p className="text-xs text-slate-400 mt-1">{item.summary}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Top 6 Standings Preview + Data Sync */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl bg-[#0F172A] border border-white/10 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-white">
                {getLeagueShortName(state.leagueId)} Zirve
              </h2>
              <button
                onClick={() => onNavigate('standings')}
                className="text-xs text-emerald-400 hover:underline cursor-pointer"
              >
                Tam Tablo
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-slate-400 border-b border-white/10">
                    <th className="py-2 text-left font-medium">#</th>
                    <th className="py-2 text-left font-medium">Kulüp</th>
                    <th className="py-2 text-right font-medium">O</th>
                    <th className="py-2 text-right font-medium">AV</th>
                    <th className="py-2 text-right font-medium">P</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {standings.slice(0, 7).map((row, idx) => {
                    const c = state.clubs[row.clubId];
                    const isMe = row.clubId === club.id;
                    return (
                      <tr key={row.clubId} className={isMe ? 'bg-emerald-500/10' : ''}>
                        <td className="py-2.5 font-mono-num text-slate-300 w-6">{idx + 1}</td>
                        <td className="py-2.5">
                          <div className="flex items-center gap-2">
                            <ClubCrest club={c} size={20} />
                            <span className={`truncate ${isMe ? 'font-bold text-emerald-300' : 'text-white'}`}>
                              {c.name}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 text-right font-mono-num text-slate-300">{row.played}</td>
                        <td className="py-2.5 text-right font-mono-num text-slate-300">
                          {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                        </td>
                        <td className="py-2.5 text-right font-mono-num font-bold text-white">{row.points}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Trophy Cabinet Card (Career & Club) */}
          <div className="rounded-2xl bg-[#0F172A] border border-white/10 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-400" />
                <h3 className="font-display text-xl font-bold text-white">Kupa Müzesi</h3>
              </div>
              <button
                onClick={() => onNavigate('fixtures')}
                className="text-xs text-emerald-400 hover:underline cursor-pointer"
              >
                Kupalara Bak
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-[#162033] border border-amber-500/25">
                <div className="text-[11px] text-slate-400">Kendi Kariyerim</div>
                <div className="font-mono-num text-2xl font-bold text-amber-400 mt-0.5">
                  {careerTrophies.length} Kupa
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#162033] border border-emerald-500/25">
                <div className="text-[11px] text-slate-400">{club.shortName} Müzesi</div>
                <div className="font-mono-num text-2xl font-bold text-emerald-400 mt-0.5">
                  {clubTrophies.length} Kupa
                </div>
              </div>
            </div>

            {careerTrophies.length > 0 || clubTrophies.length > 0 ? (
              <div className="divide-y divide-white/5 text-xs max-h-40 overflow-y-auto">
                {(careerTrophies.length >= clubTrophies.length ? careerTrophies : clubTrophies).map((t, i) => (
                  <div key={`${t.seasonLabel}_${t.competition}_${i}`} className="py-2 flex items-center justify-between gap-2">
                    <span className="text-white font-medium truncate">
                      {t.competition} ({t.clubName})
                    </span>
                    <span className="font-mono-num text-amber-300 shrink-0">{t.seasonLabel}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                Henüz kupa kazanılmadı. {getLeagueShortName(state.leagueId)}, UEFA Şampiyonlar Ligi, Türkiye Kupası ve Süper Kupa şampiyonlukları burada sergilenir.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Bottom League Statistical Leaders: Clickable Goal / Assist / Clean Sheet Tabs */}
      <div className="rounded-2xl bg-[#0F172A] border border-white/10 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              {getLeagueShortName(state.leagueId)} İstatistik Liderleri
            </h2>
            <p className="text-xs text-slate-400">
              Detaylı sıralamayı görmek için aşağıdaki liderlik kartlarından birine tıklayın.
            </p>
          </div>
          <button
            onClick={() => onNavigate('stats')}
            className="text-xs text-emerald-400 hover:underline self-start sm:self-auto cursor-pointer"
          >
            Tüm Lig İstatistikleri →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            {
              key: 'goals' as HomeLeaderTab,
              title: 'Gol Kralı',
              leader: topScorers[0],
              value: topScorers[0]?.goals ?? 0,
              unit: 'Gol',
              icon: Target,
              activeCls: 'border-emerald-500/60 bg-emerald-500/10',
              iconCls: 'text-emerald-400',
              valueCls: 'text-emerald-400',
            },
            {
              key: 'assists' as HomeLeaderTab,
              title: 'Asist Kralı',
              leader: topAssisters[0],
              value: topAssisters[0]?.assists ?? 0,
              unit: 'Asist',
              icon: Sparkles,
              activeCls: 'border-sky-500/60 bg-sky-500/10',
              iconCls: 'text-sky-400',
              valueCls: 'text-sky-400',
            },
            {
              key: 'cleanSheets' as HomeLeaderTab,
              title: 'Gol Yemeden Bitirilen Maçlar',
              leader: topCleanSheetKeepers[0],
              value: topCleanSheetKeepers[0]?.cleanSheets ?? 0,
              unit: 'Maç',
              icon: Shield,
              activeCls: 'border-amber-500/60 bg-amber-500/10',
              iconCls: 'text-amber-400',
              valueCls: 'text-amber-400',
            },
          ].map((card) => {
            const Icon = card.icon;
            const isSelected = leaderTab === card.key;
            const leaderClub = card.leader?.clubId ? state.clubs[card.leader.clubId] : undefined;
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => setLeaderTab(card.key)}
                className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                  isSelected
                    ? card.activeCls
                    : 'bg-[#080d1a]/70 border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-white">
                    <Icon className={`w-4 h-4 shrink-0 ${card.iconCls}`} />
                    <span className="truncate">{card.title}</span>
                  </span>
                  <span className={`font-mono-num text-sm font-bold shrink-0 ${card.valueCls}`}>
                    {card.value} {card.unit}
                  </span>
                </div>
                {card.leader && leaderClub ? (
                  <div className="flex items-center gap-2 mt-2.5 min-w-0">
                    <ClubCrest club={leaderClub} size={20} />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-100 truncate">
                        {card.leader.name}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {leaderClub.shortName} · {formatPositionTr(card.leader.position)}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-[11px] text-slate-500 mt-2.5">Henüz veri yok</div>
                )}
              </button>
            );
          })}
        </div>

        {/* Ranked Sequence for Selected Leaderboard */}
        <div className="rounded-xl bg-[#080d1a]/60 border border-white/10 divide-y divide-white/5">
          {activeLeaders.map((p, idx) => {
            const pClub = p.clubId ? state.clubs[p.clubId] : undefined;
            const isUserClub = p.clubId === club.id;
            const statValue =
              leaderTab === 'goals'
                ? p.goals
                : leaderTab === 'assists'
                ? p.assists
                : p.cleanSheets;
            const statLabel =
              leaderTab === 'goals'
                ? 'Gol'
                : leaderTab === 'assists'
                ? 'Asist'
                : 'Gol Yemeden';
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPlayer(p)}
                className={`w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                  isUserClub ? 'bg-emerald-500/10 hover:bg-emerald-500/15' : 'hover:bg-white/5'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono-num text-xs font-bold text-slate-400 w-6 shrink-0">
                    {idx + 1}.
                  </span>
                  {pClub && <ClubCrest club={pClub} size={22} />}
                  <div className="min-w-0">
                    <div className={`text-xs font-semibold truncate ${isUserClub ? 'text-emerald-300' : 'text-white'}`}>
                      {p.name}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {pClub?.name ?? 'Serbest'} · {formatPositionTr(p.position)} · {p.appearances} Maç
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono-num text-sm font-bold text-white">{statValue}</span>
                  <span className="text-[11px] text-slate-400">{statLabel}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
