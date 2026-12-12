import React, { useState } from 'react';
import { Newspaper, CheckCheck } from 'lucide-react';
import { CareerState, NewsItem } from '../types/game';

interface NewsScreenProps {
  state: CareerState;
  onMarkAllRead: () => void;
}

export const NewsScreen: React.FC<NewsScreenProps> = ({ state, onMarkAllRead }) => {
  const [filter, setFilter] = useState<'Tümü' | NewsItem['category']>('Tümü');

  const items = state.news.filter((n) => filter === 'Tümü' || n.category === filter);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Haberler ve Bildirimler</h1>
          <p className="text-xs text-slate-400 mt-1">
            Lig gündemi, transfer gelişmeleri, sağlık raporları ve yönetim kurulu duyuruları
          </p>
        </div>
        <button
          onClick={onMarkAllRead}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-[#162033] border border-white/10 text-xs font-medium text-white self-start cursor-pointer"
        >
          <CheckCheck className="w-4 h-4 text-emerald-400" />
          <span>Tümünü Okundu İşaretle</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5 bg-[#0F172A] border border-white/10 p-1.5 rounded-xl w-fit">
        {(['Tümü', 'Maç', 'Transfer', 'Yönetim', 'Sağlık', 'Lig'] as const).map((cat) => (
          <button
            key={cat}
            onClick={() => setFilter(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
              filter === cat ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {items.map((item) => (
          <div
            key={item.id}
            className={`p-5 rounded-2xl border transition-colors ${
              item.read
                ? 'bg-[#0F172A] border-white/8'
                : 'bg-[#121e34] border-emerald-500/35'
            }`}
          >
            <div className="flex items-center gap-2 text-xs text-slate-400 mb-1.5">
              <Newspaper className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-400 font-medium">{item.category}</span>
              <span aria-hidden="true">·</span>
              <span>{item.season} · {item.week}. Hafta</span>
              {!item.read && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300 font-semibold">Yeni</span>
                </>
              )}
            </div>
            <h3 className="font-display text-xl font-bold text-white">{item.title}</h3>
            <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">{item.summary}</p>
          </div>
        ))}
        {items.length === 0 && (
          <div className="p-8 rounded-2xl bg-[#0F172A] border border-white/10 text-center text-sm text-slate-400">
            Bu kategoride henüz haber bulunmuyor.
          </div>
        )}
      </div>
    </div>
  );
};
