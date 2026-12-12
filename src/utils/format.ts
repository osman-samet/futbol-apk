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
