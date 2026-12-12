import React from 'react';
import { Play, Users, Shield, ArrowRightLeft, Newspaper, Wallet, Award, RefreshCw, Briefcase, Trophy } from 'lucide-react';
import { CareerState, LeagueStandingRow, ScreenId } from '../types/game';
import { ClubCrest } from '../components/ClubCrest';
import { formatMoney } from '../utils/format';
import { calculateTeamStrength } from '../engine/matchEngine';
import { getDueCupMatchForUser } from '../engine/seasonEngine';

interface HomeScreenProps {
  state: CareerState;
  standings: LeagueStandingRow[];
  onNavigate: (screen: ScreenId) => void;
  onOpenIncomingOffers: () => void;
  onStartNextSeason: () => void;
  onAcceptManagerOffer: (offerId: string) => void;
  onSyncOpenData: () => void;
  syncStatus: string | null;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  state,
  standings,
  onNavigate,
  onOpenIncomingOffers,
  onStartNextSeason,
  onAcceptManagerOffer,
  onSyncOpenData,
  syncStatus,
}) => {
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
                {state.seasonLabel} Türkiye Süper Lig · {isSeasonComplete ? 'Sezon Tamamlandı' : `${state.currentWeek}. Hafta`}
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
              </div>
            </div>
          </div>

          {/* Primary Match / Next Season CTA */}
          {!isSeasonComplete && nextFixture && oppClub ? (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 bg-[#0F172A]/90 border border-white/10 rounded-xl p-4 shrink-0">
              <div className="flex items-center gap-3">
                <ClubCrest club={oppClub} size={40} />
                <div>
                  <div className={`text-[11px] font-semibold ${isCupNext ? 'text-amber-300' : 'text-slate-400'}`}>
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
                  isCupNext ? 'bg-amber-600 hover:bg-amber-500' : 'bg-emerald-600 hover:bg-emerald-500'
                }`}
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{isCupNext ? 'Kupa Maçına Çık' : 'Maç Merkezine Git'}</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center gap-4 bg-[#0F172A]/90 border border-emerald-500/30 rounded-xl p-4 shrink-0">
              <div>
                <div className="text-xs text-emerald-400 font-semibold">34. Hafta Tamamlandı</div>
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
                  Sezon başarınıza göre diğer Süper Lig kulüpleri yeni sezonda takımın başına geçmenizi istiyor.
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
        <div className="p-4 rounded-xl bg-[#0F172A] border border-white/10">
          <div className="text-xs text-slate-400">Lig Sıralaması</div>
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
        </div>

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
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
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
              <div className="text-xs text-slate-400">{club.tactics.formation} dizilişi</div>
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
                    {activeIncomingOffers.length} gelen teklif
                  </span>
                ) : (
                  'Pazar açık'
                )}
              </div>
            </button>
            <button
              onClick={() => onNavigate('finances')}
              className="p-4 rounded-xl bg-[#0F172A] border border-white/10 hover:border-emerald-500/40 text-left transition-colors cursor-pointer"
            >
              <Wallet className="w-5 h-5 text-purple-400 mb-2" />
              <div className="text-sm font-semibold text-white">Finans</div>
              <div className="text-xs text-slate-400">Bütçe & yönetim</div>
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
              <h2 className="font-display text-xl font-bold text-white">Süper Lig Zirve</h2>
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

          {/* Open Data Source Sync Card */}
          <div className="rounded-2xl bg-[#0F172A] border border-white/10 p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-white">Açık Futbol Veri Doğrulaması</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Anahtarsız TheSportsDB kaynağı ile çevrimiçi stadyum/kulüp verilerini kontrol et.
                </p>
              </div>
              <button
                onClick={onSyncOpenData}
                className="px-3.5 py-2 rounded-lg bg-[#162033] hover:bg-slate-800 border border-white/10 text-xs font-medium text-white flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5 text-emerald-400" />
                <span>Veriyi Doğrula</span>
              </button>
            </div>
            {syncStatus && (
              <div className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-2.5">
                {syncStatus}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
