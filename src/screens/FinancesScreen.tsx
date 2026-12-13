import React, { useState } from 'react';
import { Wallet, Save, Trophy } from 'lucide-react';
import { CareerState } from '../types/game';
import { formatMoney } from '../utils/format';

interface FinancesScreenProps {
  state: CareerState;
  onAdjustBudget: (transferDelta: number) => void;
  onSaveToSlot: (slotId: string) => void;
}

export const FinancesScreen: React.FC<FinancesScreenProps> = ({
  state,
  onAdjustBudget,
  onSaveToSlot,
}) => {
  const club = state.clubs[state.userClubId];
  const weeklyWages = Object.values(state.players)
    .filter((p) => p.clubId === club.id)
    .reduce((acc, p) => acc + p.wage, 0);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  const clubTrophies = (state.trophies ?? []).filter((t) => t.clubId === club.id);
  const managerTrophies = (state.trophies ?? []).filter(
    (t) => t.wonByUser || (t.wonByUser === undefined && t.clubId === club.id)
  );

  const handleSlotSave = (slotId: string, label: string) => {
    onSaveToSlot(slotId);
    setSaveToast(`${label} kaydedildi.`);
    setTimeout(() => setSaveToast(null), 2500);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-white">Kulüp Finansmanı ve Yönetim</h1>
        <p className="text-xs text-slate-400 mt-1">
          {club.name} · Sponsor: {club.sponsorName} · Kulüp İtibarı: {club.reputation}/100
        </p>
      </div>

      {/* Top Financial KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-[#0F172A] border border-white/10">
          <div className="text-xs text-slate-400">Kulüp Kasası</div>
          <div className="font-mono-num text-2xl font-bold text-white mt-1">{formatMoney(club.balance)}</div>
          <div className="text-[11px] text-slate-400 mt-1">Toplam likit bakiye</div>
        </div>

        <div className="p-4 rounded-xl bg-[#0F172A] border border-white/10">
          <div className="text-xs text-slate-400">Transfer Bütçesi</div>
          <div className="font-mono-num text-2xl font-bold text-emerald-400 mt-1">
            {formatMoney(club.transferBudget)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Kullanılabilir bonservis</div>
        </div>

        <div className="p-4 rounded-xl bg-[#0F172A] border border-white/10">
          <div className="text-xs text-slate-400">Haftalık Maaş / Bütçe</div>
          <div className="font-mono-num text-xl font-bold text-white mt-1">
            {formatMoney(weeklyWages)} <span className="text-xs text-slate-400">/ {formatMoney(club.wageBudget)}</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Sponsor Geliri: +{formatMoney(club.weeklySponsorIncome)}/hft
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#0F172A] border border-white/10">
          <div className="text-xs text-slate-400">Yönetim & Taraftar</div>
          <div className="font-mono-num text-xl font-bold text-white mt-1">
            %{club.boardConfidence} / %{club.fanSatisfaction}
          </div>
          <div className="text-[11px] text-slate-400 mt-1 truncate">Hedef: {club.seasonObjective}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Budget Control & Ledger */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-2xl bg-[#0F172A] border border-white/10 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-emerald-400" />
              <h2 className="font-display text-xl font-bold text-white">Bütçe Yönetimi</h2>
            </div>
            <p className="text-xs text-slate-400">
              Kulüp kasasından transfer bütçesine kaynak aktarabilir veya maaş bütçesini rahatlatabilirsiniz.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => onAdjustBudget(1_000_000)}
                disabled={club.balance < 1_000_000}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
              >
                Kasadan +€1M Transfer Bütçesine Aktar
              </button>
              <button
                onClick={() => onAdjustBudget(-1_000_000)}
                disabled={club.transferBudget < 1_000_000}
                className="px-4 py-2 rounded-xl bg-[#162033] hover:bg-slate-800 disabled:opacity-40 border border-white/10 text-slate-200 text-xs font-medium cursor-pointer"
              >
                €1M Kasaya İade Et
              </button>
            </div>
          </div>

          {/* Financial Ledger */}
          <div className="rounded-2xl bg-[#0F172A] border border-white/10 p-5 space-y-3">
            <h2 className="font-display text-xl font-bold text-white">Gelir ve Gider Defteri</h2>
            <div className="divide-y divide-white/5 max-h-80 overflow-y-auto pr-1">
              {state.finances.map((fin) => (
                <div key={fin.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-medium text-white">{fin.label}</div>
                    <div className="text-[11px] text-slate-400">
                      {fin.season} · {fin.week}. Hafta · {fin.category}
                    </div>
                  </div>
                  <span
                    className={`font-mono-num font-bold whitespace-nowrap ${
                      fin.amount >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {fin.amount >= 0 ? `+${formatMoney(fin.amount)}` : formatMoney(fin.amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Save Slots & Trophy Summary */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl bg-[#0F172A] border border-white/10 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Save className="w-4 h-4 text-emerald-400" />
              <h2 className="font-display text-xl font-bold text-white">Kariyer Kayıt Sistemi</h2>
            </div>
            <p className="text-xs text-slate-400">
              Oyununuz her işlemde otomatik olarak cihaz hafızasına kaydedilir. Ek yedek slotlarına manuel kayıt da alabilirsiniz.
            </p>

            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'slot_1', label: 'Slot 1' },
                { id: 'slot_2', label: 'Slot 2' },
                { id: 'slot_3', label: 'Slot 3' },
              ].map((sl) => (
                <button
                  key={sl.id}
                  onClick={() => handleSlotSave(sl.id, sl.label)}
                  className="py-2.5 rounded-xl bg-[#162033] hover:bg-emerald-600/20 border border-white/10 hover:border-emerald-500/40 text-xs font-medium text-white cursor-pointer"
                >
                  {sl.label}&apos;e Kaydet
                </button>
              ))}
            </div>

            {saveToast && (
              <div className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-lg p-2">
                {saveToast}
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-[#0F172A] border border-white/10 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              <h2 className="font-display text-xl font-bold text-white">Kulüp & Kariyer Kupa Özeti</h2>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-[#162033] border border-white/5">
                <div className="text-[11px] text-slate-400">Kariyer Kupalarım</div>
                <div className="font-mono-num text-2xl font-bold text-amber-400 mt-0.5">
                  {managerTrophies.length}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#162033] border border-white/5">
                <div className="text-[11px] text-slate-400">{club.shortName} Kupaları</div>
                <div className="font-mono-num text-2xl font-bold text-emerald-400 mt-0.5">
                  {clubTrophies.length}
                </div>
              </div>
            </div>

            {clubTrophies.length > 0 ? (
              <div className="divide-y divide-white/5 text-xs">
                {clubTrophies.map((t, idx) => (
                  <div key={`${t.seasonLabel}_${t.competition}_${idx}`} className="py-2 flex items-center justify-between">
                    <span className="text-white font-medium">{t.competition}</span>
                    <span className="font-mono-num text-amber-300">{t.seasonLabel}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                Bu kulüple henüz kupa kazanılmadı. Lig şampiyonluğu, UEFA Şampiyonlar Ligi, Türkiye Kupası veya Süper Kupa kazanarak müzeyi doldurun.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
