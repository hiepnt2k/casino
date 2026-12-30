import { SPOTS } from './spots';

export const MIN_BET = 5;
/** Results kept for the scoreboard. */
const HISTORY = 40;

/** Chips on each spot, by spot id. */
export type RouletteBets = Record<string, number>;

export interface RouletteState {
  bets: RouletteBets;
  /** Drawn when the wheel starts, shown when the ball lands. */
  result: number | null;
  /** Money the player can bet. The store fills it in from the shared wallet. */
  bankroll: number;
  phase: 'betting' | 'spinning' | 'settled';
  net: number;
  round: number;
  /** Numbers that came up, newest first. */
  history: number[];
}

export function createRouletteState(): RouletteState {
  return { bets: {}, result: null, bankroll: 0, phase: 'betting', net: 0, round: 0, history: [] };
}

export function totalBet(bets: RouletteBets): number {
  return Object.values(bets).reduce((sum, bet) => sum + bet, 0);
}

/** Chips a spot gets back, stake included. Every bet pays as if there were only 36 numbers. */
export function payout(id: string, bet: number, result: number): number {
  const spot = SPOTS.get(id);
  return spot?.numbers.includes(result) ? (bet * 36) / spot.numbers.length : 0;
}

export function startSpin(state: RouletteState, bets: RouletteBets): RouletteState {
  if (state.phase === 'spinning') return state;
  const total = totalBet(bets);
  if (total < MIN_BET || total > state.bankroll) return state;
  return {
    ...state,
    bets,
    result: Math.floor(Math.random() * 37),
    bankroll: state.bankroll - total,
    phase: 'spinning',
    net: 0,
    round: state.round + 1,
  };
}

export function finishSpin(state: RouletteState): RouletteState {
  const { result, bets } = state;
  if (state.phase !== 'spinning' || result === null) return state;
  const back = Object.entries(bets).reduce((sum, [id, bet]) => sum + payout(id, bet, result), 0);
  return {
    ...state,
    bankroll: state.bankroll + back,
    net: back - totalBet(bets),
    phase: 'settled',
    history: [result, ...state.history].slice(0, HISTORY),
  };
}

export function clearTable(state: RouletteState): RouletteState {
  return state.phase === 'settled' ? { ...state, bets: {}, net: 0, phase: 'betting' } : state;
}
