/** 75-ball bingo against the house: buy cards, 35 balls are drawn, patterns pay by a fixed table. */

export const MIN_BET = 5;
export const MAX_CARDS = 4;
export const DRAWS = 35;
export const LETTERS = ['B', 'I', 'N', 'G', 'O'] as const;
/** Middle cell of a card, marked from the start. Its number is 0. */
export const FREE_CELL = 12;

export type PrizeId = 'line' | 'corners' | 'two' | 'three' | 'cross' | 'four' | 'five';

/**
 * Lowest first. A card is paid once, for its best pattern; `pays` includes the price of the card.
 * With 35 balls this returns 96.1% (measured over 45 million cards).
 */
export const PRIZES: { id: PrizeId; name: string; pays: number }[] = [
  { id: 'line', name: '1 line', pays: 2 },
  { id: 'corners', name: '4 corners', pays: 4 },
  { id: 'two', name: '2 lines', pays: 5 },
  { id: 'three', name: '3 lines', pays: 15 },
  { id: 'cross', name: 'Big X', pays: 40 },
  { id: 'four', name: '4 lines', pays: 100 },
  { id: 'five', name: '5+ lines', pays: 500 },
];

const step = [0, 1, 2, 3, 4];
const DIAGONALS = [step.map((i) => i * 6), step.map((i) => i * 4 + 4)];
/** Cells row by row, 0 to 24. */
const LINES = [...step.map((r) => step.map((c) => r * 5 + c)), ...step.map((c) => step.map((r) => r * 5 + c)), ...DIAGONALS];
const CORNERS = [0, 4, 20, 24];

/** 25 numbers row by row. */
export type BingoCard = number[];

export interface BingoState {
  phase: 'buying' | 'drawing' | 'done';
  cards: BingoCard[];
  /** Price of each card in the current or last draw. */
  stake: number;
  /** Every ball of this draw in order. Only the first `shown` are out. */
  balls: number[];
  shown: number;
  /** What the last draw returned, and that minus what the cards cost. */
  paid: number;
  net: number;
  bankroll: number;
  round: number;
}

/** 0 to 4 for the letters B to O. */
export function column(ball: number): number {
  return Math.floor((ball - 1) / 15);
}

function draw(from: number[], count: number): number[] {
  const pool = [...from];
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(Math.random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

const range = (start: number, length: number) => Array.from({ length }, (_, i) => start + i);

export function createCard(): BingoCard {
  const columns = step.map((c) => draw(range(c * 15 + 1, 15), 5));
  return range(0, 25).map((cell) => (cell === FREE_CELL ? 0 : columns[cell % 5][Math.floor(cell / 5)]));
}

export function createBingoState(): BingoState {
  return {
    phase: 'buying',
    cards: range(0, MAX_CARDS).map(createCard),
    stake: 0,
    balls: [],
    shown: 0,
    paid: 0,
    net: 0,
    bankroll: 0,
    round: 0,
  };
}

/** Clears the last draw off the cards. */
export function clearDraw(state: BingoState): BingoState {
  if (state.phase !== 'done') return state;
  return { ...state, phase: 'buying', balls: [], shown: 0, paid: 0, net: 0 };
}

export function newCards(state: BingoState, count: number): BingoState {
  if (state.phase === 'drawing') return state;
  const cards = state.cards.map((card, i) => (i < count ? createCard() : card));
  return { ...clearDraw(state), cards };
}

export function startDraw(state: BingoState, count: number, stake: number): BingoState {
  const cost = count * stake;
  if (state.phase === 'drawing' || count < 1 || count > MAX_CARDS || stake < MIN_BET || cost > state.bankroll) return state;
  return {
    ...state,
    phase: 'drawing',
    stake,
    balls: draw(range(1, 75), DRAWS),
    shown: 0,
    paid: 0,
    net: -cost,
    bankroll: state.bankroll - cost,
    round: state.round + 1,
  };
}

export interface CardView {
  marked: boolean[];
  prize: (typeof PRIZES)[number] | null;
  /** Cells of every finished pattern. */
  winning: Set<number>;
  /** Cells that alone would finish a line or the corners. */
  waiting: Set<number>;
}

export function readCard(card: BingoCard, called: Set<number>): CardView {
  const marked = card.map((number, cell) => cell === FREE_CELL || called.has(number));
  const winning = new Set<number>();
  const waiting = new Set<number>();
  const finished = (cells: number[]) => {
    const missing = cells.filter((cell) => !marked[cell]);
    if (missing.length === 0) cells.forEach((cell) => winning.add(cell));
    if (missing.length === 1) waiting.add(missing[0]);
    return missing.length === 0;
  };
  const lines = LINES.filter(finished).length;
  const corners = finished(CORNERS);
  const cross = DIAGONALS.every((cells) => cells.every((cell) => marked[cell]));

  let id: PrizeId | null = null;
  if (lines >= 5) id = 'five';
  else if (lines === 4) id = 'four';
  else if (cross) id = 'cross';
  else if (lines === 3) id = 'three';
  else if (lines === 2) id = 'two';
  else if (corners) id = 'corners';
  else if (lines === 1) id = 'line';
  return { marked, winning, waiting, prize: PRIZES.find((prize) => prize.id === id) ?? null };
}

/** Shows the next ball; once all are out, pays the cards. `count` is how many cards are in play. */
export function nextBall(state: BingoState, count: number): BingoState {
  if (state.phase !== 'drawing') return state;
  if (state.shown < state.balls.length) return { ...state, shown: state.shown + 1 };
  const called = new Set(state.balls);
  const paid = state.cards
    .slice(0, count)
    .reduce((sum, card) => sum + state.stake * (readCard(card, called).prize?.pays ?? 0), 0);
  return { ...state, phase: 'done', paid, net: state.net + paid, bankroll: state.bankroll + paid };
}

export function finishDraw(state: BingoState, count: number): BingoState {
  if (state.phase !== 'drawing') return state;
  return nextBall({ ...state, shown: state.balls.length }, count);
}
