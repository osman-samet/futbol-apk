import React, { useMemo, useState } from 'react';
import { Trophy, Users, MapPin, Wallet, ArrowRight, FolderOpen, Trash2 } from 'lucide-react';
import { buildInitialSuperLigData, getClubOverall } from '../data/superLig2025_26';
import { ClubCrest } from '../components/ClubCrest';
import { FootballLogo } from '../components/FootballLogo';
import { SaveSlotSummary } from '../services/storage';
import { formatMoney, getLeagueName } from '../utils/format';

interface ClubSelectScreenProps {
  saveSlots: SaveSlotSummary[];
  onStartCareer: (clubId: string, managerName: string) => void;
  onLoadSaveSlot: (slot: SaveSlotSummary) => void;
  onDeleteSaveSlot: (slotId: string) => void;
  onClearAllSaves: () => void;
}

export const ClubSelectScreen: React.FC<ClubSelectScreenProps> = ({
  saveSlots,
  onStartCareer,
  onLoadSaveSlot,
  onDeleteSaveSlot,
  onClearAllSaves,
}) => {
  const initialData = useMemo(() => buildInitialSuperLigData(), []);
  const [selectedLeague, setSelectedLeague] = useState<string>('tr-super-lig');
  const clubList = useMemo(
    () =>
      Object.values(initialData.clubs)
        .filter((c) => c.leagueId === selectedLeague)
        .sort((a, b) => getClubOverall(b, initialData.players) - getClubOverall(a, initialData.players)),
    [initialData, selectedLeague]
  );

  const [selectedId, setSelectedId] = useState<string>(() => {
    const first = Object.values(initialData.clubs)
      .filter((c) => c.leagueId === 'tr-super-lig')
      .sort((a, b) => getClubOverall(b, initialData.players) - getClubOverall(a, initialData.players))[0];
    return first?.id ?? 'galatasaray';
  });
  const [managerName, setManagerName] = useState<string>('Teknik Direktör');
  const [search, setSearch] = useState('');
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const handleSelectLeague = (leagueId: string) => {
    setSelectedLeague(leagueId);
    const firstInLeague = Object.values(initialData.clubs)
      .filter((c) => c.leagueId === leagueId)
      .sort((a, b) => getClubOverall(b, initialData.players) - getClubOverall(a, initialData.players))[0];
    if (firstInLeague) {
      setSelectedId(firstInLeague.id);
    }
  };

  const selectedClub = initialData.clubs[selectedId] ?? clubList[0];
  const selectedOvr = getClubOverall(selectedClub, initialData.players);
  const selectedRoster = useMemo(
    () =>
      Object.values(initialData.players)
        .filter((p) => p.clubId === selectedClub.id)
        .sort((a, b) => b.overall - a.overall),
    [initialData.players, selectedClub.id]
  );

  const filteredClubs = clubList.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.city.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#080d1a] text-slate-100">
      {/* Hero Banner */}
      <div className="relative h-60 sm:h-72 w-full overflow-hidden border-b border-white/10">
        <img
          src="/src/assets/images/stadium_night_hero_1797107052264.jpg"
          alt="Türkiye Süper Lig Gece Stadyumu"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#080d1a] via-[#080d1a]/70 to-transparent" />
        <div className="absolute inset-0 max-w-7xl mx-auto px-4 sm:px-6 flex flex-col justify-end pb-6">
          <div className="flex items-center gap-3.5 mb-2">
            <FootballLogo size={54} className="shrink-0 shadow-lg shadow-emerald-950/50" />
            <div>
              <div className="text-xs text-emerald-400 font-semibold tracking-wide">
                2026-27 KARİYER MODU · TÜRKİYE &amp; AVRUPA LİGLERİ · ŞAMPİYONLAR LİGİ
              </div>
              <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
                FUTBOL MENAJERİ 2026
              </h1>
            </div>
          </div>
          <p className="text-sm text-slate-300 max-w-2xl">
            Süper Lig, 1. Lig, 2. Lig ile Premier League, LaLiga, Serie A, Bundesliga ve Ligue 1 dahil 170 kulüpten birinin başına geç; kadronu kur, Şampiyonlar Ligi ve ulusal kupalar için mücadele et.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-8">
        {/* Saved Careers */}
        {saveSlots.length > 0 && (
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <FolderOpen className="w-4 h-4 text-emerald-400" />
                <h2>Kayıtlı Kariyerlere Devam Et</h2>
              </div>
              {!confirmClearAll ? (
                <button
                  onClick={() => setConfirmClearAll(true)}
                  className="px-3 py-1.5 rounded-lg bg-[#0F172A] hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/30 text-xs text-slate-300 hover:text-rose-300 cursor-pointer"
                >
                  Tüm Kayıtları Sıfırla
                </button>
              ) : (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-rose-300">Tüm kayıtlar silinsin mi?</span>
                  <button
                    onClick={() => {
                      onClearAllSaves();
                      setConfirmClearAll(false);
                    }}
                    className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white font-semibold cursor-pointer"
                  >
                    Evet, Sıfırla
                  </button>
                  <button
                    onClick={() => setConfirmClearAll(false)}
                    className="px-2.5 py-1 rounded bg-slate-800 text-slate-300 cursor-pointer"
                  >
                    Vazgeç
                  </button>
                </div>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {saveSlots.map((slot) => {
                const c = initialData.clubs[slot.clubId];
                return (
                  <div
                    key={slot.slotId}
                    className="flex items-center justify-between gap-3 p-4 rounded-xl bg-[#0F172A] border border-white/10 hover:border-emerald-500/40 transition-colors"
                  >
                    <button
                      onClick={() => onLoadSaveSlot(slot)}
                      className="flex items-center gap-3 text-left min-w-0 flex-1 cursor-pointer"
                    >
                      {c && <ClubCrest club={c} size={38} />}
                      <div className="min-w-0">
                        <div className="font-semibold text-white truncate">{slot.clubName}</div>
                        <div className="text-xs text-slate-400 truncate">
                          {slot.managerName} · {slot.seasonLabel} · {slot.currentWeek}. Hafta
                        </div>
                      </div>
                    </button>
                    <button
                      onClick={() => onDeleteSaveSlot(slot.slotId)}
                      aria-label="Kaydı sil"
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Main 2-column Club Picker */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: League Tabs + 18 Clubs Grid */}
          <div className="lg:col-span-7 space-y-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#0F172A] border border-white/10 rounded-xl w-fit">
                {[
                  { id: 'tr-super-lig', label: 'Süper Lig (18)' },
                  { id: 'tr-1-lig', label: 'TFF 1. Lig (20)' },
                  { id: 'tr-2-lig-beyaz', label: '2. Lig Beyaz (18)' },
                  { id: 'tr-2-lig-kirmizi', label: '2. Lig Kırmızı (18)' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => handleSelectLeague(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      selectedLeague === tab.id
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#0F172A] border border-white/10 rounded-xl w-fit">
                {[
                  { id: 'en-premier-league', label: 'Premier League (20)' },
                  { id: 'es-la-liga', label: 'LaLiga (20)' },
                  { id: 'it-serie-a', label: 'Serie A (20)' },
                  { id: 'de-bundesliga', label: 'Bundesliga (18)' },
                  { id: 'fr-ligue-1', label: 'Ligue 1 (18)' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => handleSelectLeague(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      selectedLeague === tab.id
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-bold text-white">
                {getLeagueName(selectedLeague)} ({clubList.length} Takım)
              </h2>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Kulüp veya şehir ara..."
                className="w-full sm:w-60 px-3.5 py-2 rounded-lg bg-[#0F172A] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {filteredClubs.map((club) => {
                const ovr = getClubOverall(club, initialData.players);
                const active = club.id === selectedId;
                return (
                  <button
                    key={club.id}
                    onClick={() => setSelectedId(club.id)}
                    className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#162033] border-emerald-500 shadow-lg shadow-emerald-950/30'
                        : 'bg-[#0F172A] border-white/8 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ClubCrest club={club} size={38} />
                      <div className="min-w-0">
                        <div className="font-semibold text-white truncate">{club.name}</div>
                        <div className="text-xs text-slate-400 truncate">
                          {club.city} · Bütçe {formatMoney(club.transferBudget)}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono-num text-lg font-bold text-emerald-400">{ovr}</div>
                      <div className="text-[10px] text-slate-400">GÜÇ</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Selected Club Dossier & Start Career */}
          <div className="lg:col-span-5 bg-[#0F172A] border border-white/10 rounded-2xl p-6 space-y-5 lg:sticky lg:top-6">
            <div className="flex items-center gap-4 pb-4 border-b border-white/10">
              <ClubCrest club={selectedClub} size={56} />
              <div className="min-w-0">
                <div className="text-xs text-slate-400">
                  {selectedClub.city} · {getLeagueName(selectedClub.leagueId)}
                </div>
                <h3 className="font-display text-3xl font-bold text-white truncate">{selectedClub.name}</h3>
                <div className="text-xs text-slate-300 mt-0.5">
                  Mevcut Teknik Direktör: <span className="text-white font-medium">{selectedClub.managerName}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-[#162033] border border-white/5">
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Trophy className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Genel Takım Gücü</span>
                </div>
                <div className="font-mono-num text-xl font-bold text-white mt-1">{selectedOvr} / 100</div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#162033] border border-white/5">
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Wallet className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Transfer Bütçesi</span>
                </div>
                <div className="font-mono-num text-xl font-bold text-emerald-400 mt-1">
                  {formatMoney(selectedClub.transferBudget)}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#162033] border border-white/5">
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <MapPin className="w-3.5 h-3.5 text-sky-400" />
                  <span>Stadyum</span>
                </div>
                <div className="text-xs font-semibold text-white mt-1 truncate">{selectedClub.stadium}</div>
                <div className="font-mono-num text-[11px] text-slate-400">
                  {selectedClub.stadiumCapacity.toLocaleString('tr-TR')} kapasite
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#162033] border border-white/5">
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Users className="w-3.5 h-3.5 text-amber-400" />
                  <span>Yönetim Hedefi</span>
                </div>
                <div className="text-xs font-semibold text-white mt-1">{selectedClub.seasonObjective}</div>
              </div>
            </div>

            {/* Key Players Preview */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-300">Kilit Oyuncular</div>
              <div className="divide-y divide-white/5 rounded-xl bg-[#162033] border border-white/5 px-3.5">
                {selectedRoster.slice(0, 5).map((p) => (
                  <div key={p.id} className="flex items-center justify-between py-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono-num text-slate-400 w-5">{p.shirtNumber}</span>
                      <span className="text-white font-medium truncate">{p.name}</span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-slate-400">{p.age}y</span>
                      <span className="font-mono-num font-bold text-emerald-400">{p.overall}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Manager Name & Start CTA */}
            <div className="space-y-3 pt-2 border-t border-white/10">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Menajer Adınız
                </label>
                <input
                  type="text"
                  value={managerName}
                  onChange={(e) => setManagerName(e.target.value)}
                  maxLength={32}
                  placeholder="Adınızı girin..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#080d1a] border border-white/15 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <button
                onClick={() => onStartCareer(selectedClub.id, managerName)}
                className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-lg shadow-emerald-950/50"
              >
                <span>{selectedClub.name} ile Kariyere Başla</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
