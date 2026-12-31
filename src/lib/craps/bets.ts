export const POINTS = [4, 5, 6, 8, 9, 10] as const;
export type Point = (typeof POINTS)[number];
export const HARD = [4, 6, 8, 10] as const;
type Hard = (typeof HARD)[number];

export type CrapsBet =
  | 'pass'
  | 'dontPass'
  | 'passOdds'
  | 'dontOdds'
  | 'come'
  | 'dontCome'
  | `come${Point}`
  | `dont${Point}`
  | `place${Point}`
  | `hard${Hard}`
  | 'field'
  | 'any7'
  | 'anyCraps'
  | 'two'
  | 'three'
  | 'eleven'
  | 'twelve';

/** Money on each spot. Empty spots are left out. */
export type CrapsBets = Partial<Record<CrapsBet, number>>;

export function isPoint(total: number): total is Point {
  return (POINTS as readonly number[]).includes(total);
}

/** Profit for each unit bet on a number, when it comes before a seven. */
export const TRUE_ODDS: Record<Point, [number, number]> = {
  4: [2, 1],
  5: [3, 2],
  6: [6, 5],
  8: [6, 5],
  9: [3, 2],
  10: [2, 1],
};
export const PLACE_ODDS: Record<Point, [number, number]> = {
  4: [9, 5],
  5: [7, 5],
  6: [7, 6],
  8: [7, 6],
  9: [7, 5],
  10: [9, 5],
};
export const HARD_ODDS: Record<Hard, number> = { 4: 7, 6: 9, 8: 9, 10: 7 };

/** Odds behind the pass line are capped at this many times the line bet. Behind don't pass it is always six. */
export const MAX_ODDS: Record<Point, number> = { 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3 };
export const MAX_LAY = 6;

/** Bets decided by the very next roll, with their profit to one. The field is apart: it depends on the number. */
export const ONE_ROLL: Record<'any7' | 'anyCraps' | 'two' | 'three' | 'eleven' | 'twelve', { totals: number[]; pays: number }> = {
  any7: { totals: [7], pays: 4 },
  anyCraps: { totals: [2, 3, 12], pays: 7 },
  two: { totals: [2], pays: 30 },
  three: { totals: [3], pays: 15 },
  eleven: { totals: [11], pays: 15 },
  twelve: { totals: [12], pays: 30 },
};

/** Field profit to one by total. Any other total loses. */
export const FIELD: Record<number, number> = { 2: 2, 3: 1, 4: 1, 9: 1, 10: 1, 11: 1, 12: 3 };
