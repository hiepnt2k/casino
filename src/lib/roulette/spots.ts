/** Pockets of a single-zero wheel, clockwise. */
export const WHEEL = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29,
  7, 28, 12, 35, 3, 26,
];

const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

export type PocketColor = 'green' | 'red' | 'black';

export function colorOf(n: number): PocketColor {
  if (n === 0) return 'green';
  return REDS.has(n) ? 'red' : 'black';
}

/**
 * A place to put chips. Positions are in table units: `a` runs along the table from the zero
 * (0 to 1) through the twelve rows of numbers (1 to 13) to the column bets (13 to 14), and
 * `b` runs across it: numbers 0 to 3, dozens 3 to 4, even-money bets 4 to 5.
 */
export interface Spot {
  id: string;
  label: string;
  numbers: number[];
  /** Centre and size of the area that takes the bet. */
  a: number;
  b: number;
  w: number;
  h: number;
  /** A printed box, as opposed to a line between boxes. */
  box: boolean;
}

/** Half the width of the strip around a line that counts as "on the line". */
const LINE = 0.2;

const spots: Spot[] = [];

function box(id: string, label: string, numbers: number[], a: number, b: number, w = 1, h = 1) {
  spots.push({ id, label, numbers, a: a + w / 2, b: b + h / 2, w, h, box: true });
}

/** A bet on the line between numbers, reaching `w` by `h` around its point. */
function line(label: string, numbers: number[], a: number, b: number, w: number, h: number) {
  spots.push({ id: numbers.join('-'), label, numbers, a, b, w, h, box: false });
}

const all = Array.from({ length: 36 }, (_, i) => i + 1);
const pick = (test: (n: number) => boolean) => all.filter(test);
const T = LINE * 2;
const L = 1 - T;

box('0', '0', [0], 0, 0, 1, 3);
for (const n of all) {
  box(String(n), String(n), [n], 1 + Math.floor((n - 1) / 3), 2 - ((n - 1) % 3));
}
for (let i = 0; i < 3; i += 1) {
  box(`col${i + 1}`, `Column ${i + 1}`, pick((n) => (n - 1) % 3 === i), 13, 2 - i);
  const from = i * 12 + 1;
  box(`doz${i + 1}`, `${from} to ${from + 11}`, pick((n) => n >= from && n < from + 12), 1 + i * 4, 3, 4);
}
box('low', '1 to 18', pick((n) => n <= 18), 1, 4, 2);
box('even', 'Even', pick((n) => n % 2 === 0), 3, 4, 2);
box('red', 'Red', pick((n) => colorOf(n) === 'red'), 5, 4, 2);
box('black', 'Black', pick((n) => colorOf(n) === 'black'), 7, 4, 2);
box('odd', 'Odd', pick((n) => n % 2 === 1), 9, 4, 2);
box('high', '19 to 36', pick((n) => n >= 19), 11, 4, 2);

for (let row = 0; row < 12; row += 1) {
  const n = row * 3 + 1;
  const mid = row + 1.5;
  const end = row + 2;
  line(`Split ${n} and ${n + 1}`, [n, n + 1], mid, 2, L, T);
  line(`Split ${n + 1} and ${n + 2}`, [n + 1, n + 2], mid, 1, L, T);
  line(`Street ${n} to ${n + 2}`, [n, n + 1, n + 2], mid, 3, L, T);
  if (row === 11) continue;
  for (let i = 0; i < 3; i += 1) line(`Split ${n + i} and ${n + i + 3}`, [n + i, n + i + 3], end, 2.5 - i, T, L);
  for (let i = 0; i < 2; i += 1) {
    const m = n + i;
    line(`Corner ${m}, ${m + 1}, ${m + 3}, ${m + 4}`, [m, m + 1, m + 3, m + 4], end, 2 - i, T, T);
  }
  line(`Two streets ${n} to ${n + 5}`, [n, n + 1, n + 2, n + 3, n + 4, n + 5], end, 3, T, T);
}
for (let i = 0; i < 3; i += 1) line(`Split 0 and ${i + 1}`, [0, i + 1], 1, 2.5 - i, T, L);
line('Trio 0, 1, 2', [0, 1, 2], 1, 2, T, T);
line('Trio 0, 2, 3', [0, 2, 3], 1, 1, T, T);
line('First four 0 to 3', [0, 1, 2, 3], 1, 3, T, T);

export const SPOTS: ReadonlyMap<string, Spot> = new Map(spots.map((spot) => [spot.id, spot]));

/** Odds as printed on the table: 35 for a single number, 1 for red or black. */
export function odds(spot: Spot): number {
  return 36 / spot.numbers.length - 1;
}
