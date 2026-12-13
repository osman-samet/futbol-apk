import type { RawClubSeed, RawPlayerInput } from './superLig2025_26';
import type { FormationName, Position } from '../types/game';

export type TuplePlayer = [
  name: string,
  age: number,
  pos: Position,
  shirt: number,
  nat: string,
  ovr: number,
  pot?: number,
  sec?: Position[]
];

export interface CompactClubDef {
  id: string;
  leagueId: string;
  name: string;
  shortName: string;
  city: string;
  stadium: string;
  capacity: number;
  manager: string;
  colors: [string, string, string];
  rep: number;
  budget: number;
  wage: number;
  balance: number;
  obj: string;
  target: number;
  sponsor: string;
  spIncome: number;
  fm: FormationName;
  roster: TuplePlayer[];
}

function mapRoster(items: TuplePlayer[]): RawPlayerInput[] {
  return items.map(([name, age, position, shirt, nat, ovr, pot, secondaryPositions]) => ({
    name,
    age,
    position,
    shirt,
    nat,
    ovr,
    ...(pot !== undefined ? { pot } : {}),
    ...(secondaryPositions ? { secondaryPositions } : {}),
  }));
}

export function toEuroSeeds(defs: CompactClubDef[]): RawClubSeed[] {
  return defs.map((d) => ({
    id: d.id,
    leagueId: d.leagueId,
    name: d.name,
    shortName: d.shortName,
    city: d.city,
    stadium: d.stadium,
    capacity: d.capacity,
    manager: d.manager,
    primaryColor: d.colors[0],
    secondaryColor: d.colors[1],
    accentColor: d.colors[2],
    reputation: d.rep,
    transferBudget: d.budget,
    wageBudget: d.wage,
    balance: d.balance,
    objective: d.obj,
    targetMinPosition: d.target,
    sponsorName: d.sponsor,
    weeklySponsorIncome: d.spIncome,
    formation: d.fm,
    roster: mapRoster(d.roster),
  }));
}
