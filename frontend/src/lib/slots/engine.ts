export type SlotSymbol = '7' | 'K' | 'B' | 'C' | 'S' | 'H' | 'W' | '*';
export type LineSymbol = Exclude<SlotSymbol, 'W' | '*'>;

export const REELS = 5;
export const ROWS = 3;
/** Total bets. Each is split evenly over the ten lines. */
export const BETS = [10, 20, 50, 100, 200] as const;
export const MIN_BET = BETS[0];
export const FREE_SPINS = 10;
export const FREE_MULTIPLIER = 2;

/** Symbols in the order they pass, one string per reel. Wilds are only on the middle three. */
const STRIPS = [
  'KCH7CHSCK7SKBSHBCSHCSBHS*BH',
  'CBSKHSCHWCHSC7HBC7KSW*BSHBSKH',
  'KSBHKSHCS7BWH*SCK7SWHSCHBCHBC',
  'KSH*S7HWK7HKSHBCSHCSBCWBCSHCB',
  'HBSHBSCKSH7*HSCBSHCB7KHCKSC',
].map((strip) => [...strip] as SlotSymbol[]);

/** Row crossed on each reel, top row first. */
export const LINES: readonly (readonly number[])[] = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
  [0, 0, 1, 2, 2],
  [2, 2, 1, 0, 0],
  [1, 0, 0, 0, 1],
  [1, 2, 2, 2, 1],
  [1, 0, 1, 2, 1],
];

/**
 * Pays for 3, 4 and 5 in a row from the left, times the bet on one line.
 * With these strips the machine returns about 96% of what is bet, free spins included.
 */
export const LINE_PAYS: Record<LineSymbol, readonly [number, number, number]> = {
  '7': [40, 200, 1000],
  K: [20, 80, 300],
  B: [10, 40, 150],
  C: [8, 25, 80],
  S: [5, 12, 40],
  H: [4, 10, 30],
};

/** Pays for 3, 4 and 5 bonus chips anywhere, times the total bet. */
export const BONUS_PAYS = [2, 10, 50] as const;

export interface LineWin {
  /** Index into LINES. */
  line: number;
  symbol: LineSymbol;
  count: number;
  amount: number;
}

export interface SlotsState {
  /** Money the player can bet. The store fills it in from the shared wallet. */
  bankroll: number;
  bet: number;
  /** Strip position shown in the top row of each reel. */
  stops: number[];
  /** Where the reels stood before this spin. */
  previous: number[];
  /** The result is fixed as soon as the reels start, and paid when they stop. */
  spinning: boolean;
  /** This spin was free, so it cost nothing and pays double. */
  free: boolean;
  freeLeft: number;
  /** Won so far in the current run of free spins. */
  freeWon: number;
  wins: LineWin[];
  bonusCount: number;
  payout: number;
  message: string;
  round: number;
}

export function createSlotsState(): SlotsState {
  const stops = [0, 0, 0, 0, 0];
  return {
    bankroll: 0,
    bet: 20,
    stops,
    previous: stops,
    spinning: false,
    free: false,
    freeLeft: 0,
    freeWon: 0,
    wins: [],
    bonusCount: 0,
    payout: 0,
    message: 'Pick a bet and spin.',
    round: 0,
  };
}

/** Symbol at a strip position, which may run past either end. */
export function symbolAt(reel: number, position: number): SlotSymbol {
  const strip = STRIPS[reel];
  return strip[((position % strip.length) + strip.length) % strip.length];
}

/** The chosen bet, or the largest one the bankroll still covers. Zero when broke. */
export function playableBet(state: SlotsState): number {
  // Free spins replay the bet that won them, whatever is left in the bankroll.
  if (state.freeLeft > 0) return state.bet;
  return BETS.findLast((bet) => bet <= state.bet && bet <= state.bankroll) ?? 0;
}

export function setBet(state: SlotsState, bet: number): SlotsState {
  if (state.spinning || state.freeLeft > 0 || bet > state.bankroll) return state;
  return { ...state, bet };
}

/** Wins for a set of stops. */
export function evaluate(stops: number[], bet: number, multiplier: number) {
  const grid = stops.map((stop, reel) => Array.from({ length: ROWS }, (_, row) => symbolAt(reel, stop + row)));
  const lineBet = bet / LINES.length;

  const wins: LineWin[] = [];
  LINES.forEach((rows, line) => {
    const symbols = rows.map((row, reel) => grid[reel][row]);
    // The first reel has no wilds, so it always names the symbol.
    const symbol = symbols[0];
    if (symbol === '*' || symbol === 'W') return;
    const broken = symbols.findIndex((s) => s !== symbol && s !== 'W');
    const count = broken < 0 ? REELS : broken;
    if (count < 3) return;
    wins.push({ line, symbol, count, amount: LINE_PAYS[symbol][count - 3] * lineBet * multiplier });
  });

  const bonusCount = grid.flat().filter((s) => s === '*').length;
  const bonusPay = bonusCount >= 3 ? BONUS_PAYS[bonusCount - 3] * bet * multiplier : 0;
  return { wins, bonusCount, payout: wins.reduce((sum, win) => sum + win.amount, 0) + bonusPay };
}

/** Takes the bet and picks where every reel will stop. */
export function startSpin(state: SlotsState): SlotsState {
  if (state.spinning) return state;
  const free = state.freeLeft > 0;
  const bet = playableBet(state);
  if (bet === 0) return state;
  return {
    ...state,
    bet,
    bankroll: free ? state.bankroll : state.bankroll - bet,
    previous: state.stops,
    stops: STRIPS.map((strip) => Math.floor(Math.random() * strip.length)),
    spinning: true,
    free,
    freeLeft: free ? state.freeLeft - 1 : 0,
    freeWon: free ? state.freeWon : 0,
    wins: [],
    bonusCount: 0,
    payout: 0,
    message: free ? 'Free spin. Wins pay double.' : 'Good luck.',
    round: state.round + 1,
  };
}

/** The reels have stopped: pay the wins and add any free spins. */
export function finishSpin(state: SlotsState): SlotsState {
  if (!state.spinning) return state;
  const { wins, bonusCount, payout } = evaluate(state.stops, state.bet, state.free ? FREE_MULTIPLIER : 1);
  const triggered = bonusCount >= 3;
  const freeLeft = state.freeLeft + (triggered ? FREE_SPINS : 0);
  const freeWon = state.free ? state.freeWon + payout : 0;

  let message = 'No win this time.';
  if (wins.length > 0) message = wins.length === 1 ? 'One winning line.' : `${wins.length} winning lines.`;
  if (triggered) message = state.free ? `${FREE_SPINS} more free spins!` : `You won ${FREE_SPINS} free spins!`;
  else if (state.free && freeLeft === 0) message = `Free spins over. They paid ${freeWon.toLocaleString('en-US')}.`;

  return {
    ...state,
    bankroll: state.bankroll + payout,
    spinning: false,
    freeLeft,
    freeWon,
    wins,
    bonusCount,
    payout,
    message,
  };
}
