import type { Finish, GameState, Player } from './types';

/** Payouts for nine players, first place first. Together they are the nine buy-ins of 10,000. */
export const PRIZES: readonly number[] = [
  27_000, 18_000, 12_600, 9_450, 7_200, 5_580, 4_320, 3_240, 2_610,
];

/**
 * Independent Chip Model (Malmuth-Harville): what one stack is worth in prize money.
 * A player finishes first in proportion to their chips, then the same again for second
 * among the rest, and so on.
 */
export function icmValue(stacks: readonly number[], hero: number, prizes: readonly number[]): number {
  const others = stacks.filter((_, i) => i !== hero);
  const n = others.length;
  // reach[mask]: chance that exactly the players in `mask` took the top places.
  const reach = new Float64Array(1 << n);
  reach[0] = 1;
  let value = 0;
  for (let mask = 0; mask < reach.length; mask++) {
    if (reach[mask] === 0) continue;
    let placed = 0;
    let left = stacks[hero];
    for (let i = 0; i < n; i++) {
      if (mask & (1 << i)) placed += 1;
      else left += others[i];
    }
    // Players without chips share whatever places remain.
    const even = left <= 0 ? 1 / (n - placed + 1) : 0;
    value += reach[mask] * (even || stacks[hero] / left) * (prizes[placed] ?? 0);
    for (let i = 0; i < n; i++) {
      if (!(mask & (1 << i))) reach[mask | (1 << i)] += reach[mask] * (even || others[i] / left);
    }
  }
  return value;
}

/** Everyone still in the tournament, including players all-in this hand. */
function stillIn(state: GameState): Player[] {
  return state.players.filter((p) => p.chips + p.totalBet > 0);
}

/** With two players left second prize is locked up, so chips and money move together. */
export function icmMatters(state: GameState): boolean {
  return (state.prizes?.length ?? 0) > 1 && stillIn(state).length > 2;
}

/**
 * Turns a change in a player's stack into what it is worth, measured in chips at their
 * current stack. Losing 1,000 costs more than winning 1,000 pays. The chips come from,
 * or go to, `rivals`, who also hold the pot when this player gives it up.
 */
export function chipWorth(state: GameState, me: Player, rivals: Player[]): (delta: number) => number {
  if (!icmMatters(state) || rivals.length === 0) return (delta) => delta;
  const table = stillIn(state);
  const hero = table.findIndex((p) => p.id === me.id);
  const against = new Set(rivals.map((p) => p.id));
  const pool = me.chips + state.pot + rivals.reduce((sum, p) => sum + p.chips, 0);
  const weight = rivals.reduce((sum, p) => sum + p.chips + p.totalBet, 0) || 1;

  const money = (stack: number): number => {
    const mine = Math.min(pool, Math.max(0, stack));
    const stacks = table.map((p) => {
      if (p.id === me.id) return mine;
      return against.has(p.id) ? ((pool - mine) * (p.chips + p.totalBet)) / weight : p.chips;
    });
    return icmValue(stacks, hero, state.prizes);
  };

  const now = money(me.chips);
  const step = Math.max(1, Math.min(me.chips, state.bigBlind) / 2);
  const slope = (money(me.chips + step) - money(me.chips - step)) / (2 * step);
  if (!(slope > 0)) return (delta) => delta;
  return (delta) => (money(me.chips + delta) - now) / slope;
}

/** Equity needed to risk `lose` for a gain of `win`, with prize money taken into account. */
export function priceOf(worth: (delta: number) => number, lose: number, win: number): number {
  const cost = -worth(-lose);
  const gain = worth(win);
  return cost + gain > 0 ? cost / (cost + gain) : 1;
}

/** Extra equity, beyond 50%, a player needs to flip for stacks against `rival`. */
export function riskPremium(state: GameState, me: Player, rival: Player): number {
  if (!icmMatters(state)) return 0;
  const table = stillIn(state);
  const stacks = table.map((p) => p.chips + p.totalBet);
  const hero = table.findIndex((p) => p.id === me.id);
  const foe = table.findIndex((p) => p.id === rival.id);
  if (hero < 0 || foe < 0) return 0;
  const stake = Math.min(stacks[hero], stacks[foe]);
  const after = (change: number) =>
    icmValue(
      stacks.map((stack, i) => (i === hero ? stack + change : i === foe ? stack - change : stack)),
      hero,
      state.prizes,
    );
  const now = after(0);
  const cost = now - after(-stake);
  const gain = after(stake) - now;
  return cost + gain > 0 ? cost / (cost + gain) - 0.5 : 0;
}

/**
 * Places and prizes for players who just lost their last chips. When several go out in
 * one hand, whoever started it with more chips finishes higher, and equal stacks split.
 */
export function settleFinishes(state: GameState): Finish[] {
  const done = state.finishes ?? [];
  const known = new Set(done.map((f) => f.playerId));
  const prize = (place: number) => state.prizes?.[place - 1] ?? 0;
  const out = state.players
    .filter((p) => p.chips <= 0 && p.holeCards.length > 0 && !known.has(p.id))
    .sort((a, b) => a.totalBet - b.totalBet);
  const next = [...done];
  let place = state.players.length - done.length;
  for (let i = 0; i < out.length; ) {
    const tied = out.filter((p) => p.totalBet === out[i].totalBet);
    const top = place - tied.length + 1;
    const share = Math.floor(tied.reduce((sum, _, k) => sum + prize(top + k), 0) / tied.length);
    for (const p of tied) next.push({ playerId: p.id, place: top, prize: share });
    place -= tied.length;
    i += tied.length;
  }
  const alive = state.players.filter((p) => p.chips > 0);
  if (alive.length === 1 && !known.has(alive[0].id)) {
    next.push({ playerId: alive[0].id, place: 1, prize: prize(1) });
  }
  return next;
}
