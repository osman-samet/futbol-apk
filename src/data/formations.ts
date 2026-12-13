import { FormationName, Player, Position, Tactics } from '../types/game';

export interface FormationSlot {
  index: number;
  label: string;
  role: Position;
  x: number; // 0..100 percentage left-to-right
  y: number; // 0..100 percentage top (attack) to bottom (GK)
}

export const FORMATIONS: Record<FormationName, FormationSlot[]> = {
  '4-3-3': [
    { index: 0, label: 'KL', role: 'GK', x: 50, y: 90 },
    { index: 1, label: 'SLB', role: 'DEF', x: 16, y: 72 },
    { index: 2, label: 'STP', role: 'DEF', x: 38, y: 75 },
    { index: 3, label: 'STP', role: 'DEF', x: 62, y: 75 },
    { index: 4, label: 'SĞB', role: 'DEF', x: 84, y: 72 },
    { index: 5, label: 'MO', role: 'MID', x: 28, y: 48 },
    { index: 6, label: 'MDO', role: 'MID', x: 50, y: 54 },
    { index: 7, label: 'MO', role: 'MID', x: 72, y: 48 },
    { index: 8, label: 'SLK', role: 'FWD', x: 20, y: 22 },
    { index: 9, label: 'SNT', role: 'FWD', x: 50, y: 15 },
    { index: 10, label: 'SĞK', role: 'FWD', x: 80, y: 22 },
  ],
  '4-2-3-1': [
    { index: 0, label: 'KL', role: 'GK', x: 50, y: 90 },
    { index: 1, label: 'SLB', role: 'DEF', x: 16, y: 73 },
    { index: 2, label: 'STP', role: 'DEF', x: 38, y: 76 },
    { index: 3, label: 'STP', role: 'DEF', x: 62, y: 76 },
    { index: 4, label: 'SĞB', role: 'DEF', x: 84, y: 73 },
    { index: 5, label: 'MDO', role: 'MID', x: 36, y: 56 },
    { index: 6, label: 'MDO', role: 'MID', x: 64, y: 56 },
    { index: 7, label: 'SLK', role: 'MID', x: 18, y: 34 },
    { index: 8, label: 'MOO', role: 'MID', x: 50, y: 36 },
    { index: 9, label: 'SĞK', role: 'MID', x: 82, y: 34 },
    { index: 10, label: 'SNT', role: 'FWD', x: 50, y: 15 },
  ],
  '4-4-2': [
    { index: 0, label: 'KL', role: 'GK', x: 50, y: 90 },
    { index: 1, label: 'SLB', role: 'DEF', x: 16, y: 72 },
    { index: 2, label: 'STP', role: 'DEF', x: 38, y: 75 },
    { index: 3, label: 'STP', role: 'DEF', x: 62, y: 75 },
    { index: 4, label: 'SĞB', role: 'DEF', x: 84, y: 72 },
    { index: 5, label: 'SLO', role: 'MID', x: 16, y: 46 },
    { index: 6, label: 'MO', role: 'MID', x: 38, y: 50 },
    { index: 7, label: 'MO', role: 'MID', x: 62, y: 50 },
    { index: 8, label: 'SĞO', role: 'MID', x: 84, y: 46 },
    { index: 9, label: 'SNT', role: 'FWD', x: 37, y: 18 },
    { index: 10, label: 'SNT', role: 'FWD', x: 63, y: 18 },
  ],
  '3-5-2': [
    { index: 0, label: 'KL', role: 'GK', x: 50, y: 90 },
    { index: 1, label: 'STP', role: 'DEF', x: 26, y: 74 },
    { index: 2, label: 'STP', role: 'DEF', x: 50, y: 77 },
    { index: 3, label: 'STP', role: 'DEF', x: 74, y: 74 },
    { index: 4, label: 'SLK', role: 'MID', x: 14, y: 46 },
    { index: 5, label: 'MDO', role: 'MID', x: 35, y: 55 },
    { index: 6, label: 'MOO', role: 'MID', x: 50, y: 40 },
    { index: 7, label: 'MDO', role: 'MID', x: 65, y: 55 },
    { index: 8, label: 'SĞK', role: 'MID', x: 86, y: 46 },
    { index: 9, label: 'SNT', role: 'FWD', x: 37, y: 18 },
    { index: 10, label: 'SNT', role: 'FWD', x: 63, y: 18 },
  ],
  '5-3-2': [
    { index: 0, label: 'KL', role: 'GK', x: 50, y: 90 },
    { index: 1, label: 'SLB', role: 'DEF', x: 12, y: 68 },
    { index: 2, label: 'STP', role: 'DEF', x: 31, y: 75 },
    { index: 3, label: 'STP', role: 'DEF', x: 50, y: 77 },
    { index: 4, label: 'STP', role: 'DEF', x: 69, y: 75 },
    { index: 5, label: 'SĞB', role: 'DEF', x: 88, y: 68 },
    { index: 6, label: 'MO', role: 'MID', x: 28, y: 47 },
    { index: 7, label: 'MDO', role: 'MID', x: 50, y: 53 },
    { index: 8, label: 'MO', role: 'MID', x: 72, y: 47 },
    { index: 9, label: 'SNT', role: 'FWD', x: 37, y: 19 },
    { index: 10, label: 'SNT', role: 'FWD', x: 63, y: 19 },
  ],
  '4-1-4-1': [
    { index: 0, label: 'KL', role: 'GK', x: 50, y: 90 },
    { index: 1, label: 'SLB', role: 'DEF', x: 16, y: 73 },
    { index: 2, label: 'STP', role: 'DEF', x: 38, y: 76 },
    { index: 3, label: 'STP', role: 'DEF', x: 62, y: 76 },
    { index: 4, label: 'SĞB', role: 'DEF', x: 84, y: 73 },
    { index: 5, label: 'MDO', role: 'MID', x: 50, y: 59 },
    { index: 6, label: 'SLO', role: 'MID', x: 16, y: 38 },
    { index: 7, label: 'MO', role: 'MID', x: 38, y: 42 },
    { index: 8, label: 'MO', role: 'MID', x: 62, y: 42 },
    { index: 9, label: 'SĞO', role: 'MID', x: 84, y: 38 },
    { index: 10, label: 'SNT', role: 'FWD', x: 50, y: 16 },
  ],
};

export const DEFAULT_TACTICS: Tactics = {
  formation: '4-2-3-1',
  attackingMentality: 3,
  defensiveApproach: 3,
  pressing: 3,
  passingStyle: 3,
  width: 3,
  defensiveLine: 3,
  tempo: 3,
};

export const TACTIC_LABELS = {
  attackingMentality: ['Çok Savunmacı', 'Savunma Ağırlıklı', 'Dengeli', 'Hücum Ağırlıklı', 'Tam Hücum'],
  defensiveApproach: ['Temkinli', 'Pozisyonel', 'Standart', 'Sert Müdahale', 'Agresif'],
  pressing: ['Düşük Blok', 'Orta Saha Pres', 'Dengeli Pres', 'Önde Baskı', 'Gegenpress'],
  passingStyle: ['Uzun Top', 'Doğrudan', 'Karma', 'Kısa Pas', 'Tiki-Taka'],
  width: ['Çok Dar', 'Dar', 'Dengeli', 'Geniş', 'Tam Kanat'],
  defensiveLine: ['Çok Derin', 'Derin', 'Normal', 'Önde', 'Ofsayt Tuzağı'],
  tempo: ['Yavaş Kontrol', 'Sabırlı', 'Normal', 'Hızlı', 'Çok Yüksek Tempo'],
} as const;

export function getPositionFitPenalty(
  playerOrPos: Player | Position,
  slotRole: Position,
  slotLabel?: string
): number {
  const playerPos = typeof playerOrPos === 'string' ? playerOrPos : playerOrPos.position;
  const secondary = typeof playerOrPos === 'string' ? [] : playerOrPos.secondaryPositions ?? [];

  if (playerPos === slotRole) return 0;
  if (secondary.includes(slotRole)) return 0;

  // Kanatlar forvet, forvetler kanat (ve MOO) oynayabilir
  const isWingOrAttackSlot =
    slotLabel === 'SLK' ||
    slotLabel === 'SĞK' ||
    slotLabel === 'SLO' ||
    slotLabel === 'SĞO' ||
    slotLabel === 'MOO';

  if (isWingOrAttackSlot && (playerPos === 'FWD' || playerPos === 'MID')) {
    return 0;
  }

  // Kanat/hücum profilli orta sahalar da forvet hattında cezasız oynayabilir
  if (slotRole === 'FWD' && playerPos === 'MID') {
    if (typeof playerOrPos !== 'string') {
      const a = playerOrPos.attributes;
      if (a.pace + a.shooting + a.dribbling >= a.defending * 2.5 + 80) {
        return 0;
      }
    }
  }

  if (playerPos === 'GK' || slotRole === 'GK') return 26;
  if (
    (playerPos === 'DEF' && slotRole === 'MID') ||
    (playerPos === 'MID' && slotRole === 'DEF') ||
    (playerPos === 'MID' && slotRole === 'FWD') ||
    (playerPos === 'FWD' && slotRole === 'MID')
  ) {
    return 7;
  }
  return 14; // DEF <-> FWD
}

export function getEffectiveOverall(
  player: Player,
  slotRole: Position,
  slotLabel?: string
): number {
  const penalty = getPositionFitPenalty(player, slotRole, slotLabel);
  return Math.max(35, player.overall - penalty);
}

