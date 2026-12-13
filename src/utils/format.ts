import { Position } from '../types/game';

export function formatMoney(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}€${(abs / 1_000_000).toFixed(2)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}€${Math.round(abs / 1_000)}B`;
  }
  return `${sign}€${abs.toLocaleString('tr-TR')}`;
}

export function formatPositionTr(pos: Position): string {
  switch (pos) {
    case 'GK':
      return 'KL';
    case 'DEF':
      return 'DEF';
    case 'MID':
      return 'ORT';
    case 'FWD':
      return 'FOR';
  }
}

export function positionTextColor(pos: Position): string {
  switch (pos) {
    case 'GK':
      return 'text-amber-400';
    case 'DEF':
      return 'text-sky-400';
    case 'MID':
      return 'text-emerald-400';
    case 'FWD':
      return 'text-rose-400';
  }
}

export function getPlayerAvgRating(ratingSum: number, ratingCount: number): string {
  if (ratingCount === 0) return '-';
  return (ratingSum / ratingCount).toFixed(1);
}

export function getLeagueName(leagueId: string): string {
  switch (leagueId) {
    case 'tr-super-lig':
      return 'Türkiye Süper Lig';
    case 'tr-1-lig':
      return 'TFF 1. Lig';
    case 'tr-2-lig-beyaz':
      return 'TFF 2. Lig Beyaz Grup';
    case 'tr-2-lig-kirmizi':
      return 'TFF 2. Lig Kırmızı Grup';
    case 'tr-2-lig':
      return 'TFF 2. Lig';
    case 'en-premier-league':
      return 'Premier League';
    case 'es-la-liga':
      return 'LaLiga';
    case 'it-serie-a':
      return 'Serie A';
    case 'de-bundesliga':
      return 'Bundesliga';
    case 'fr-ligue-1':
      return 'Ligue 1';
    case 'uefa-champions-league':
      return 'UEFA Şampiyonlar Ligi';
    default:
      return 'Türkiye Süper Lig';
  }
}

export function getLeagueShortName(leagueId: string): string {
  switch (leagueId) {
    case 'tr-super-lig':
      return 'Süper Lig';
    case 'tr-1-lig':
      return '1. Lig';
    case 'tr-2-lig-beyaz':
      return '2. Lig Beyaz';
    case 'tr-2-lig-kirmizi':
      return '2. Lig Kırmızı';
    case 'tr-2-lig':
      return '2. Lig';
    case 'en-premier-league':
      return 'Premier League';
    case 'es-la-liga':
      return 'LaLiga';
    case 'it-serie-a':
      return 'Serie A';
    case 'de-bundesliga':
      return 'Bundesliga';
    case 'fr-ligue-1':
      return 'Ligue 1';
    case 'uefa-champions-league':
      return 'Şamp. Ligi';
    default:
      return 'Süper Lig';
  }
}

