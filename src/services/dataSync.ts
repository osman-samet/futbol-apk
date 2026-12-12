import { CareerState } from '../types/game';

export interface DataSourceInfo {
  name: string;
  apiKeyRequired: boolean;
  cost: string;
  scope: string;
  notes: string;
}

export const FOOTBALL_DATA_SOURCES: DataSourceInfo[] = [
  {
    name: 'Yerel Doğrulanmış 2025-26 Süper Lig Paketi',
    apiKeyRequired: false,
    cost: 'Ücretsiz (Çevrimdışı Dahili)',
    scope: '18 Süper Lig kulübü, stadyumlar, teknik direktörler ve doğrulanmış kadrolar',
    notes: 'İnternetsiz kariyer modu için doğrudan APK/uygulama içine gömülüdür.',
  },
  {
    name: 'TheSportsDB (Genel JSON API - Test Anahtarı 3)',
    apiKeyRequired: false,
    cost: 'Ücretsiz Katman / $9 Destekçi',
    scope: 'Türkiye Süper Lig takım ve stadyum temel bilgileri',
    notes: 'API anahtarı gerektirmeden çevrimiçi kulüp/stadyum doğrulaması için kullanılabilir.',
  },
  {
    name: 'OpenFootball (football.db / CC0)',
    apiKeyRequired: false,
    cost: 'Ücretsiz (Açık Kaynak CC0)',
    scope: 'Avrupa ligleri fikstür ve sonuç JSON/TXT veri setleri',
    notes: 'Premier Lig, La Liga, Bundesliga ve Serie A genişletme paketleri için ideal statik veri.',
  },
  {
    name: 'API-Football / football-data.org',
    apiKeyRequired: true,
    cost: 'Ücretsiz Limitli (100 istek/gün) · Ücretli Planlar Mevcut',
    scope: 'Canlı skorlar, anlık transferler ve kapsamlı oyuncu istatistikleri',
    notes: 'Ticari ve anlık canlı veri akışı zorunluysa ücretsiz limit sonrası ücretli abonelik gerekir.',
  },
];

interface SportsDBTeam {
  strTeam?: string;
  strStadium?: string;
  intStadiumCapacity?: string;
}

export async function syncSuperLigMetadataFromOpenSource(
  state: CareerState
): Promise<{ updatedState: CareerState; syncedCount: number; message: string }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(
      'https://www.thesportsdb.com/api/v1/json/3/search_all_teams.php?l=Turkish%20Super%20Lig',
      { signal: controller.signal }
    );
    clearTimeout(timer);

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = (await res.json()) as { teams?: SportsDBTeam[] };
    const remoteTeams = data.teams ?? [];
    if (remoteTeams.length === 0) {
      return {
        updatedState: state,
        syncedCount: 0,
        message: 'Açık kaynaklı API yanıt verdi ancak güncel Süper Lig kaydı bulunamadı.',
      };
    }

    const nextClubs = { ...state.clubs };
    let syncedCount = 0;

    Object.values(nextClubs).forEach((club) => {
      const normalized = club.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      const match = remoteTeams.find((rt) => {
        const rName = (rt.strTeam ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
        return rName.includes(normalized) || normalized.includes(rName);
      });
      if (match) {
        syncedCount++;
        const cap = match.intStadiumCapacity ? parseInt(match.intStadiumCapacity, 10) : NaN;
        nextClubs[club.id] = {
          ...club,
          stadium: match.strStadium && match.strStadium.length > 3 ? match.strStadium : club.stadium,
          stadiumCapacity: !Number.isNaN(cap) && cap > 2000 ? cap : club.stadiumCapacity,
        };
      }
    });

    const now = new Date().toISOString();
    return {
      updatedState: {
        ...state,
        clubs: nextClubs,
        dataSourceUpdatedAt: now,
      },
      syncedCount,
      message: `TheSportsDB açık veri kaynağından ${syncedCount} kulübün stadyum ve lig verisi doğrulandı.`,
    };
  } catch {
    return {
      updatedState: state,
      syncedCount: 0,
      message: 'Çevrimdışı mod veya ağ erişimi kısıtlı: Dahili doğrulanmış 2025-26 veritabanı kullanılıyor.',
    };
  }
}
