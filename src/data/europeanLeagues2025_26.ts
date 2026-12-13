import type { RawClubSeed } from './superLig2025_26';
import { PREMIER_LEAGUE_SEEDS } from './euroPremierLeague';
import { LA_LIGA_SEEDS } from './euroLaLiga';
import { SERIE_A_SEEDS } from './euroSerieA';
import { BUNDESLIGA_SEEDS } from './euroBundesliga';
import { LIGUE_1_SEEDS } from './euroLigue1';

export const EUROPEAN_LEAGUE_CLUB_SEEDS: RawClubSeed[] = [
  ...PREMIER_LEAGUE_SEEDS,
  ...LA_LIGA_SEEDS,
  ...SERIE_A_SEEDS,
  ...BUNDESLIGA_SEEDS,
  ...LIGUE_1_SEEDS,
];
