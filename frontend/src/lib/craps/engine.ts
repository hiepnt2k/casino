import {
  FIELD,
  HARD,
  HARD_ODDS,
  MAX_LAY,
  MAX_ODDS,
  ONE_ROLL,
  PLACE_ODDS,
  POINTS,
  TRUE_ODDS,
  isPoint,
  type CrapsBet,
  type CrapsBets,
  type Point,
} from './bets';

export const MIN_BET = 5;
/** Rolls kept for the scoreboard. */
const HISTORY = 40;

export type Dice = [number, number];

export interface CrapsRoll {
  total: number;
  /** A seven that ended a point, which loses the pass line. */
  sevenOut: boolean;
  /** The point was rolled again, which wins the pass line. */
  made: boolean;
}

export interface CrapsState {
  /** Chips on the table. They have already left the bankroll. */
  bets: CrapsBets;
  /** Number to roll again before a seven, or null before the come-out roll. */
  point: Point | null;
  /** Drawn when the dice are thrown, shown when they stop. */
  dice: Dice | null;
  rolling: boolean;
  /** Money the player can bet. The store fills it in from the shared wallet. */
  bankroll: number;
  /** Profit or loss of each bet the last roll decided. */
  results: CrapsBets;
  net: number;
  message: string;
  round: number;
  /** Newest first. */
  history: CrapsRoll[];
  /** Bets on the last come-out roll, to put down again. */
  repeat: CrapsBets;
}

export function createCrapsState(): CrapsState {
  return {
    bets: {},
    point: null,
    dice: null,
    rolling: false,
    bankroll: 0,
    results: {},
    net: 0,
    message: '',
    round: 0,
    history: [],
    repeat: {},
  };
}

const entries = (bets: CrapsBets) => Object.entries(bets) as [CrapsBet, number][];

export function totalBet(bets: CrapsBets): number {
  return entries(bets).reduce((sum, [, bet]) => sum + bet, 0);
}

/** Why a bet cannot be made right now, or null when it can. */
export function refusal({ point, bets, rolling }: CrapsState, id: CrapsBet): string | null {
  if (rolling) return 'Wait for the dice.';
  if (id === 'pass' || id === 'dontPass') {
    return point === null ? null : 'Line bets are taken before the come-out roll. Try Come instead.';
  }
  if (id === 'come' || id === 'dontCome') {
    return point === null ? 'Come bets open once there is a point. Bet the line first.' : null;
  }
  if (id === 'passOdds' || id === 'dontOdds') {
    const [line, name] = id === 'passOdds' ? [bets.pass, 'Pass Line'] : [bets.dontPass, 'Don’t Pass'];
    if (point === null || !line) return `Odds go behind a ${name} bet once there is a point.`;
    return (bets[id] ?? 0) < line * oddsLimit(id, point) ? null : `Odds are at the limit of ${oddsLimit(id, point)} times the line bet.`;
  }
  return null;
}

function oddsLimit(id: 'passOdds' | 'dontOdds', point: Point): number {
  return id === 'passOdds' ? MAX_ODDS[point] : MAX_LAY;
}

/**
 * What a chip is worth on a spot. Bets that pay in sixths take six for every five, as at a
 * real table, so that wins come out whole. Odds stop at their limit.
 */
export function stakeFor(state: CrapsState, id: CrapsBet, chip: number): number {
  if (refusal(state, id) !== null) return 0;
  const inSixes = id === 'place6' || id === 'place8' || id === 'dontOdds';
  const stake = inSixes ? (chip * 6) / 5 : chip;
  if ((id === 'passOdds' || id === 'dontOdds') && state.point !== null) {
    const line = (id === 'passOdds' ? state.bets.pass : state.bets.dontPass) ?? 0;
    return Math.min(stake, line * oddsLimit(id, state.point) - (state.bets[id] ?? 0));
  }
  return stake;
}

export function putBet(state: CrapsState, id: CrapsBet, stake: number): CrapsState {
  if (stake <= 0 || stake > state.bankroll || refusal(state, id) !== null) return state;
  return {
    ...state,
    bets: { ...state.bets, [id]: (state.bets[id] ?? 0) + stake },
    bankroll: state.bankroll - stake,
  };
}

export function takeBack(state: CrapsState, id: CrapsBet, stake: number): CrapsState {
  const bet = state.bets[id] ?? 0;
  if (state.rolling || stake > bet) return state;
  const { [id]: _, ...rest } = state.bets;
  return {
    ...state,
    bets: bet === stake ? rest : { ...rest, [id]: bet - stake },
    bankroll: state.bankroll + stake,
  };
}

/** Line bets stay down once there is a point, and come bets once they have moved to a number. */
export function isLocked(point: Point | null, id: CrapsBet): boolean {
  if (id === 'pass' || id === 'dontPass') return point !== null;
  return /^(come|dont)\d/.test(id);
}

export function takeDownAll(state: CrapsState): CrapsState {
  return entries(state.bets).reduce(
    (next, [id, bet]) => (isLocked(state.point, id) ? next : takeBack(next, id, bet)),
    state,
  );
}

export function repeatBets(state: CrapsState): CrapsState {
  if (state.rolling || state.point !== null || totalBet(state.bets) > 0) return state;
  const total = totalBet(state.repeat);
  if (total === 0 || total > state.bankroll) return state;
  return { ...state, bets: state.repeat, bankroll: state.bankroll - total };
}

export function throwDice(state: CrapsState): CrapsState {
  if (state.rolling || totalBet(state.bets) === 0) return state;
  const die = () => 1 + Math.floor(Math.random() * 6);
  const comeOut = state.point === null;
  const free = entries(state.bets).filter(([id]) => !isLocked(null, id));
  return {
    ...state,
    dice: [die(), die()],
    rolling: true,
    results: {},
    net: 0,
    round: state.round + 1,
    repeat: comeOut && free.length > 0 ? Object.fromEntries(free) : state.repeat,
  };
}

/** The dice have stopped: pay, collect and move the bets. */
export function landDice(state: CrapsState): CrapsState {
  if (!state.rolling || !state.dice) return state;
  const { dice, point } = state;
  const total = dice[0] + dice[1];
  const { bets, back, results } = resolve(state.bets, point, dice);
  const sevenOut = point !== null && total === 7;
  const made = point === total;
  let next = point;
  if (point === null) next = isPoint(total) ? total : null;
  else if (sevenOut || made) next = null;
  return {
    ...state,
    bets,
    point: next,
    rolling: false,
    bankroll: state.bankroll + back,
    results,
    net: totalBet(results),
    message: call(total, point),
    history: [{ total, sevenOut, made }, ...state.history].slice(0, HISTORY),
  };
}

function call(total: number, point: Point | null): string {
  if (point !== null) {
    if (total === 7) return 'Seven out. Pass loses.';
    return total === point ? 'Point made. Pass wins.' : `The point is still ${point}.`;
  }
  if (isPoint(total)) return `The point is ${total}.`;
  if (total === 7 || total === 11) return 'Pass wins.';
  return total === 12 ? 'Craps. Pass loses, Don’t Pass is a push.' : 'Craps. Pass loses.';
}

/**
 * Settles one roll. Winning bets are paid and stay on the table, except odds and bets on a come
 * number, which are finished and go back with their profit. `back` is what the player receives.
 */
export function resolve(bets: CrapsBets, point: Point | null, dice: Dice) {
  const total = dice[0] + dice[1];
  const hard = dice[0] === dice[1];
  const left: CrapsBets = { ...bets };
  const results: CrapsBets = {};
  let back = 0;

  const win = (id: CrapsBet, profit: number, done = false) => {
    results[id] = profit;
    back += profit;
    if (done) giveBack(id);
  };
  const lose = (id: CrapsBet) => {
    results[id] = -(left[id] ?? 0);
    delete left[id];
  };
  const giveBack = (id: CrapsBet) => {
    back += left[id] ?? 0;
    delete left[id];
  };
  const pay = (bet: number, [profit, unit]: [number, number]) => (bet * profit) / unit;

  // Bets on numbers first: a come bet may move onto one of them on this same roll.
  for (const n of POINTS) {
    const come = left[`come${n}`];
    if (come && total === n) win(`come${n}`, come, true);
    else if (come && total === 7) lose(`come${n}`);

    const dont = left[`dont${n}`];
    if (dont && total === 7) win(`dont${n}`, dont, true);
    else if (dont && total === n) lose(`dont${n}`);

    // Place bets rest on the come-out roll.
    const place = left[`place${n}`];
    if (place && point !== null) {
      if (total === n) win(`place${n}`, pay(place, PLACE_ODDS[n]));
      else if (total === 7) lose(`place${n}`);
    }
  }

  // So do hardways.
  for (const n of HARD) {
    const bet = left[`hard${n}`];
    if (!bet || point === null) continue;
    if (total === n && hard) win(`hard${n}`, bet * HARD_ODDS[n]);
    else if (total === n || total === 7) lose(`hard${n}`);
  }

  if (left.field) {
    if (FIELD[total]) win('field', left.field * FIELD[total]);
    else lose('field');
  }
  for (const id of Object.keys(ONE_ROLL) as (keyof typeof ONE_ROLL)[]) {
    const bet = left[id];
    if (!bet) continue;
    if (ONE_ROLL[id].totals.includes(total)) win(id, bet * ONE_ROLL[id].pays);
    else lose(id);
  }

  if (point === null) {
    firstRoll('pass', 'dontPass');
  } else {
    if (left.passOdds) {
      if (total === point) win('passOdds', pay(left.passOdds, TRUE_ODDS[point]), true);
      else if (total === 7) lose('passOdds');
    }
    if (left.dontOdds) {
      const [profit, unit] = TRUE_ODDS[point];
      if (total === 7) win('dontOdds', pay(left.dontOdds, [unit, profit]), true);
      else if (total === point) lose('dontOdds');
    }
    if (left.pass) {
      if (total === point) win('pass', left.pass);
      else if (total === 7) lose('pass');
    }
    if (left.dontPass) {
      if (total === 7) win('dontPass', left.dontPass);
      else if (total === point) lose('dontPass');
    }

    firstRoll('come', 'dontCome');
    if (isPoint(total)) {
      if (left.come) {
        left[`come${total}`] = left.come;
        delete left.come;
      }
      if (left.dontCome) {
        left[`dont${total}`] = left.dontCome;
        delete left.dontCome;
      }
    }
    // With the point gone, the come spots are closed.
    if (total === 7) {
      giveBack('come');
      giveBack('dontCome');
    }
  }

  return { bets: left, back, results };

  /** The first roll of a line or come bet: 7 and 11 against 2, 3 and 12. */
  function firstRoll(forId: 'pass' | 'come', againstId: 'dontPass' | 'dontCome') {
    const natural = total === 7 || total === 11;
    const craps = total === 2 || total === 3 || total === 12;
    const forBet = left[forId];
    if (forBet && natural) win(forId, forBet);
    else if (forBet && craps) lose(forId);
    const against = left[againstId];
    if (against && natural) lose(againstId);
    // Twelve is a push.
    else if (against && craps && total !== 12) win(againstId, against);
  }
}
