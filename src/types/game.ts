export type Position = 'GK' | 'DEF' | 'MID' | 'FWD';

export type FormationName =
  | '4-3-3'
  | '4-2-3-1'
  | '4-4-2'
  | '3-5-2'
  | '5-3-2'
  | '4-1-4-1';

export type ScreenId =
  | 'home'
  | 'club-select'
  | 'squad'
  | 'tactics'
  | 'training'
  | 'fixtures'
  | 'standings'
  | 'match-center'
  | 'transfers'
  | 'finances'
  | 'news'
  | 'stats';

export type TrainingFocus =
  | 'balanced'
  | 'pace'
  | 'shooting'
  | 'passing'
  | 'dribbling'
  | 'defending'
  | 'physical'
  | 'goalkeeping';

export type TeamTrainingFocus =
  | 'balanced'
  | 'attack'
  | 'midfield'
  | 'defense'
  | 'fitness'
  | 'goalkeeping';

export type TrainingIntensity = 'light' | 'normal' | 'intense';

export interface PlayerAttributes {
  pace: number;       // Hız
  shooting: number;   // Şut
  passing: number;    // Pas
  dribbling: number;  // Dribling
  defending: number;  // Savunma
  physical: number;   // Fizik
  stamina: number;    // Dayanıklılık
  goalkeeping: number;// Kalecilik
}

export interface Player {
  id: string;
  name: string;
  age: number;
  position: Position;
  secondaryPositions?: Position[];
  shirtNumber: number;
  nationality: string;
  clubId: string | null; // null = free agent
  overall: number;
  potential: number;
  marketValue: number; // in EUR (e.g. 12_500_000)
  wage: number;        // weekly EUR
  contractYears: number;
  attributes: PlayerAttributes;
  condition: number;   // 0-100
  morale: number;      // 0-100
  injuryWeeks: number; // 0 = healthy
  suspendedMatches: number; // 0 = eligible
  yellowCards: number;
  redCards: number;
  goals: number;
  assists: number;
  appearances: number;
  cleanSheets: number;
  ratingSum: number;
  ratingCount: number;
  isTransferListed: boolean;
  isLoanListed: boolean;
  onLoanFromClubId?: string | null;
  loanWeeksRemaining?: number;
  isVerifiedReal: boolean;
  isAcademyProspect?: boolean;
  dataSourceNote?: string;
  trainingFocus?: TrainingFocus;
  trainingXp?: number;
  seasonTrainingGains?: number;
  trainingTargetPosition?: Position | null;
  trainingPositionProgress?: number;
  isRegen?: boolean;
  retiredLegendFrom?: string;
}

export interface Tactics {
  formation: FormationName;
  attackingMentality: number; // 1 (Çok Savunmacı) - 5 (Çok Hücumcu)
  defensiveApproach: number;  // 1 (Bekle & Karşıla) - 5 (Agresif Müdahale)
  pressing: number;           // 1 (Düşük Blok) - 5 (Gegenpress)
  passingStyle: number;       // 1 (Doğrudan Uzun) - 5 (Kısa Tiki-Taka)
  width: number;              // 1 (Dar Merkez) - 5 (Çok Geniş Kanat)
  defensiveLine: number;      // 1 (Derin Savunma) - 5 (Önde Çizgi)
  tempo: number;              // 1 (Yavaş Kontrol) - 5 (Çok Yüksek Tempo)
}

export interface Club {
  id: string;
  leagueId: string;
  name: string;
  shortName: string;
  city: string;
  stadium: string;
  stadiumCapacity: number;
  managerName: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  reputation: number; // 1-100
  transferBudget: number; // EUR
  wageBudget: number; // weekly EUR budget cap
  balance: number; // overall club cash balance EUR
  boardConfidence: number; // 0-100
  fanSatisfaction: number; // 0-100
  seasonObjective: string;
  targetMinPosition: number;
  sponsorName: string;
  weeklySponsorIncome: number;
  startingXIIds: string[]; // 11 player IDs matching formation order
  benchIds: string[];      // up to 9 bench IDs
  tactics: Tactics;
}

export type MatchEventType =
  | 'kickoff'
  | 'attack'
  | 'shot_saved'
  | 'shot_missed'
  | 'goal'
  | 'yellow_card'
  | 'red_card'
  | 'injury'
  | 'substitution'
  | 'halftime'
  | 'fulltime';

export interface MatchEvent {
  id: string;
  minute: number;
  type: MatchEventType;
  clubId?: string;
  playerId?: string;
  assistPlayerId?: string;
  subInPlayerId?: string;
  text: string;
}

export interface MatchStats {
  homePossession: number;
  awayPossession: number;
  homeShots: number;
  awayShots: number;
  homeShotsOnTarget: number;
  awayShotsOnTarget: number;
  homeCorners: number;
  awayCorners: number;
  homeFouls: number;
  awayFouls: number;
  homeYellowCards: number;
  awayYellowCards: number;
  homeRedCards: number;
  awayRedCards: number;
  homeXG: number;
  awayXG: number;
}

export interface MatchPlayerRating {
  playerId: string;
  clubId: string;
  name: string;
  position: Position;
  rating: number;
  goals: number;
  assists: number;
  yellowCard: boolean;
  redCard: boolean;
}

export type CompetitionType = 'league' | 'turkish_cup' | 'super_cup' | 'champions_league';

export interface Fixture {
  id: string;
  leagueId: string;
  week: number;
  competition?: CompetitionType;
  cupRound?: number;
  cupRoundLabel?: string;
  scheduledAfterWeek?: number;
  penaltiesWinnerClubId?: string;
  penaltyScore?: string;
  homeClubId: string;
  awayClubId: string;
  played: boolean;
  homeGoals: number | null;
  awayGoals: number | null;
  events: MatchEvent[];
  stats?: MatchStats;
  playerRatings?: MatchPlayerRating[];
  manOfTheMatchId?: string;
  attendance?: number;
}

export interface LeagueStandingRow {
  clubId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  form: ('G' | 'B' | 'M')[];
}

export interface NewsItem {
  id: string;
  week: number;
  season: string;
  category: 'Maç' | 'Transfer' | 'Yönetim' | 'Sağlık' | 'Lig';
  title: string;
  summary: string;
  clubId?: string;
  read: boolean;
}

export interface FinanceRecord {
  id: string;
  week: number;
  season: string;
  label: string;
  amount: number; // positive = income, negative = expense
  category: 'Bilet' | 'Sponsorluk' | 'Maaş' | 'Transfer' | 'Ödül';
}

export interface SeasonHistoryEntry {
  seasonLabel: string;
  clubId: string;
  clubName: string;
  finalPosition: number;
  points: number;
  championClubName: string;
  topScorerName: string;
  topScorerGoals: number;
  prizeMoney: number;
  outcome: 'Şampiyon' | 'Şampiyonlar Ligi' | 'Üst Lige Yükseldi' | 'Avrupa Kupası' | 'Hedef Tamamlandı' | 'Orta Sıra' | 'Küme Düştü' | 'Görevden Alındı';
}

export interface LeagueConfig {
  id: string;
  name: string;
  country: string;
  season: string;
  teamCount: number;
  status: 'active' | 'planned';
  description: string;
}

export interface IncomingTransferOffer {
  id: string;
  playerId: string;
  buyingClubId: string;
  offeredFee: number;
  week: number;
}

export interface ManagerJobOffer {
  id: string;
  clubId: string;
  offeredTransferBudget: number;
  seasonObjective: string;
  prestigeLabel: string;
  reason: string;
}

export interface TrophyRecord {
  seasonLabel: string;
  competition:
    | 'Süper Lig'
    | 'TFF 1. Lig'
    | 'TFF 2. Lig Beyaz Grup'
    | 'TFF 2. Lig Kırmızı Grup'
    | 'TFF 2. Lig'
    | 'Premier League'
    | 'LaLiga'
    | 'Serie A'
    | 'Bundesliga'
    | 'Ligue 1'
    | 'Türkiye Kupası'
    | 'TFF Süper Kupa'
    | 'UEFA Şampiyonlar Ligi';
  clubId: string;
  clubName: string;
  wonByUser?: boolean;
}

export interface ActiveTrainingProgram {
  teamFocus: TeamTrainingFocus;
  intensity: TrainingIntensity;
  totalMatches: 3 | 4;
  remainingMatches: number;
  startedAtWeek: number;
}

export interface CareerState {
  saveId: string;
  managerName: string;
  userClubId: string;
  leagueId: string;
  seasonLabel: string; // e.g. '2026-27'
  seasonNumber: number;
  currentWeek: number; // 1..34 (35 = season complete)
  totalWeeks: number;
  clubs: Record<string, Club>;
  players: Record<string, Player>;
  fixtures: Fixture[];
  cupFixtures?: Fixture[];
  news: NewsItem[];
  finances: FinanceRecord[];
  history: SeasonHistoryEntry[];
  trophies?: TrophyRecord[];
  incomingOffers?: IncomingTransferOffer[];
  managerJobOffers?: ManagerJobOffer[];
  teamTrainingFocus?: TeamTrainingFocus;
  trainingIntensity?: TrainingIntensity;
  trainingDurationChoice?: 3 | 4;
  activeTrainingProgram?: ActiveTrainingProgram | null;
  lastTrainingWeek?: number;
  lastTrainingReport?: string[];
  isSacked: boolean;
  lastSavedAt: string;
  dataSourceUpdatedAt?: string;
}
