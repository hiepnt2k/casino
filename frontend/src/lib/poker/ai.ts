import type { ActionResult, Card, GameState, Player, Street, TableAction } from './types';
import { createDeck, removeCards } from './deck';
import { chipWorth, icmMatters, priceOf, riskPremium } from './icm';
import { chartPosition, isBigBlind } from './position';
import { resize, topHands } from './pushfold';
import { tendency } from './reads';
import { equityAgainst, fastScore, hasStrongDraw, packCard, type Combo } from './equity';
import {
  CALL_FOUR_BET,
  FIVE_BET,
  FOUR_BET_BLUFF,
  ISO_VALUE,
  OVERLIMP,
  bigRaiseRange,
  bluffThreeBet,
  checkedBlindRange,
  continueVsThreeBet,
  defendRange,
  flatRange,
  handKey,
  holds,
  inSet,
  isLate,
  openRange,
  pushRange,
  rangeSet,
  rejamRange,
  shallowFlat,
  styleOf,
  valueThreeBet,
  type Style,
} from './ranges';

const SAMPLES = 900;
const BOARD_SIZE: Record<Street, number> = { preflop: 0, flop: 3, turn: 4, river: 5, showdown: 5 };

/** How far each style leans from the break-even line, as a share of the pot. */
const CALL_LEAN: Record<Style, number> = { nit: -0.04, tag: 0, lag: 0.01, station: 0.09 };
/** How often a weak hand is allowed to consider betting. */
const BLUFF_RATE: Record<Style, number> = { nit: 0.35, tag: 0.6, lag: 0.8, station: 0.15 };

/* ---------------------------------- table reading ---------------------------------- */

function toCall(state: GameState, me: Player): number {
  return Math.max(0, Math.min(state.currentBet - me.betThisStreet, me.chips));
}

function canCheck(state: GameState, me: Player): boolean {
  return state.currentBet <= me.betThisStreet;
}

function liveOpponents(state: GameState, me: Player): Player[] {
  return state.players.filter((p) => p.id !== me.id && !p.isFolded && p.holeCards.length > 0);
}

function preflopRaises(state: GameState): TableAction[] {
  return state.history.filter(
    (action) => action.street === 'preflop' && (action.kind === 'raise' || action.kind === 'bet'),
  );
}

/** Nit game fee this player would owe for putting chips in now. */
function nitFee(state: GameState, me: Player): number {
  if (state.nitId !== me.id || me.enteredPot) return 0;
  const seated = state.players.filter(
    (p) => p.id !== me.id && (p.chips > 0 || p.holeCards.length > 0),
  ).length;
  return Math.min(me.chips, state.bigBlind * seated);
}

/**
 * What paying the nit fee now costs compared with folding. The fee stays due until the nit
 * plays a hand, so folding only puts it off. Most of it is lost either way.
 */
function feeToPlay(fee: number): number {
  return fee * 0.2;
}

/** Pot this player can actually win after calling, ignoring side pots they do not cover. */
function potAfterCall(state: GameState, me: Player, call: number): number {
  const mine = me.totalBet + call;
  return state.players.reduce(
    (sum, p) => sum + (p.id === me.id ? mine : Math.min(p.totalBet, mine)),
    0,
  );
}

/** Street total at which this player and the deepest live opponent are all-in. */
function effectiveTotal(state: GameState, me: Player): number {
  const mine = me.chips - nitFee(state, me) + me.betThisStreet;
  const theirs = liveOpponents(state, me).map((p) => p.chips + p.betThisStreet);
  return Math.max(0, Math.min(mine, Math.max(0, ...theirs)));
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/* ------------------------------------- actions ------------------------------------- */

function callOrCheck(call: number): ActionResult {
  return call > 0 ? { type: 'call' } : { type: 'check' };
}

/** Raise so the street total becomes `targetTotal`, or a legal min-raise. */
function raiseTo(state: GameState, me: Player, targetTotal: number): ActionResult {
  const call = toCall(state, me);
  const minExtra = state.currentBet + state.minRaise - me.betThisStreet;
  const extra = Math.min(
    Math.max(Math.round(targetTotal) - me.betThisStreet, minExtra),
    me.chips,
  );
  return extra > call ? { type: 'raise', amount: extra } : callOrCheck(call);
}

/** Preflop raise that turns into an all-in once it would commit most of the stack. */
function preflopRaise(state: GameState, me: Player, targetTotal: number): ActionResult {
  const limit = effectiveTotal(state, me);
  return raiseTo(state, me, targetTotal >= limit * 0.4 ? limit : targetTotal);
}

/* ---------------------------------- opponent ranges --------------------------------- */

type WeightedSets = [Set<string>, number][];

/** Hands a player just calls one raise with. The big blind adjusts to who raised. */
function callingRange(state: GameState, player: Player, style: Style): Set<string> {
  const position = chartPosition(state, player);
  const first = preflopRaises(state)[0];
  const raiser = first && state.players.find((p) => p.id === first.playerId);
  if (!raiser || !isBigBlind(position)) return flatRange(position, style);
  return defendRange(chartPosition(state, raiser), first.to / state.bigBlind, style);
}

/** Opening range, stretched or shrunk to match what the human has been doing. */
function openingRange(state: GameState, player: Player, style: Style): Set<string> {
  const range = openRange(chartPosition(state, player), style);
  return player.isHuman ? resize(range, clamp(tendency(state, 'open'), 0.5, 3)) : range;
}

/** Hands an opponent can hold from preflop action alone. Never looks at their cards. */
function preflopSets(state: GameState, player: Player): WeightedSets {
  const style: Style = player.isHuman ? 'tag' : styleOf(player.name);
  const position = chartPosition(state, player);
  const raises = preflopRaises(state);
  const bb = state.bigBlind;
  const last = raises[raises.length - 1];
  const lastOwnRaise = raises.map((action) => action.playerId).lastIndexOf(player.id);
  const called = state.history.some(
    (a) => a.playerId === player.id && a.street === 'preflop' && a.kind === 'call',
  );

  const big = (size: number, index: number): Set<string> => {
    const range = bigRaiseRange(position, size, index);
    if (!player.isHuman) return range;
    const habit = index > 0 ? 'threeBet' : size <= 13 ? 'open' : 'jam';
    return resize(range, clamp(tendency(state, habit), 0.6, 8));
  };

  if (lastOwnRaise >= 0 && last.playerId === player.id) {
    // Only the part someone else can match counts: 30bb into a 10bb stack is a 10bb all-in.
    const covered = Math.max(
      ...state.players
        .filter((p) => p.id !== player.id && !p.isFolded && p.holeCards.length > 0)
        .map((p) => p.chips + p.totalBet),
    );
    const size = Math.min(last.to, covered) / bb;
    const previous = raises[lastOwnRaise - 1]?.to ?? bb;
    const allIn = player.isAllIn && player.totalBet === last.to;
    if ((allIn && last.to > previous * 3.5) || (lastOwnRaise === 0 && size > 5)) {
      return [[big(size, lastOwnRaise), 1]];
    }
    if (allIn && size <= 13) return [[big(size, lastOwnRaise), 1]];
    if (lastOwnRaise === 0) return [[openingRange(state, player, style), 1]];
    if (lastOwnRaise === 1 && position === 'HUBB' && covered <= bb * 25) {
      const habit = player.isHuman ? clamp(tendency(state, 'threeBet'), 0.6, 4) : 1;
      return [[resize(rejamRange(covered / bb, true, true), habit), 1]];
    }
    if (lastOwnRaise === 1) {
      const opener = state.players.find((p) => p.id === raises[0].playerId);
      const late = opener ? isLate(chartPosition(state, opener)) : false;
      const habit = player.isHuman ? clamp(tendency(state, 'threeBet'), 0.5, 4) : 1;
      return [
        [resize(valueThreeBet(late), habit), 1],
        [bluffThreeBet(position, style), clamp(0.35 * habit, 0, 1)],
      ];
    }
    return [
      [continueVsThreeBet(style, position).fourBet, 1],
      [rangeSet(FOUR_BET_BLUFF), 0.25],
    ];
  }

  if (called && last && last.to > bb * 5 && raises.length === 1) {
    return [[rangeSet('77+ ATs+ AJo+ KQs'), 1]];
  }
  if (called && raises.length >= 3) return [[rangeSet(`${CALL_FOUR_BET} KK+ AKs`), 1]];
  if (called && raises.length === 2) {
    const plan = continueVsThreeBet(style, position);
    return [
      [plan.call, 1],
      [plan.fourBet, 0.15],
    ];
  }
  if (called) return [[callingRange(state, player, style), 1]];
  if (isBigBlind(position)) return [[checkedBlindRange(), 1]];
  return [[openingRange(state, player, style), 1]];
}

function buildCombos(sets: WeightedSets, dead: Card[]): Combo[] {
  const deck = removeCards(createDeck(), dead);
  const combos: Combo[] = [];
  for (let i = 0; i < deck.length; i++) {
    for (let j = i + 1; j < deck.length; j++) {
      const key = handKey(deck[i], deck[j]);
      const weight = sets.reduce((max, [set, w]) => (set.has(key) ? Math.max(max, w) : max), 0);
      if (weight > 0) combos.push({ a: packCard(deck[i]), b: packCard(deck[j]), key, weight });
    }
  }
  return combos;
}

function rampUp(value: number, from: number, width = 0.05): number {
  return 1 / (1 + Math.exp((from - value) / width));
}

/** Chance that a hand at percentile `rank` of its range calls a bet. */
function callChance(rank: number, draw: boolean, pressure: number): number {
  const chance = Math.max(0.03, rampUp(rank, pressure * 1.1));
  return draw ? Math.max(chance, pressure < 0.45 ? 0.85 : 0.45) : chance;
}

/** Chance that a hand bets or raises `size` times the pot: strong hands plus some bluffs. */
function betChance(
  rank: number,
  draw: boolean,
  size: number,
  wide: boolean,
  raise: boolean,
  habit = 1,
): number {
  let from = 0.4 + 0.3 * Math.min(size, 1) + 0.1 * Math.min(Math.max(size - 1, 0), 2);
  if (wide && size <= 0.8) from -= 0.2;
  if (raise) from += 0.12;
  from = clamp(from - 0.25 * (habit - 1), 0.1, 0.95);
  const balance = size / (1 + size);
  // Players rarely bluff enough when they shove far more than the pot.
  const bluff = Math.min(0.9, (habit * (size > 2 ? 0.25 : 1) * balance * (1 - from)) / from);
  const chance = bluff + (1 - bluff) * rampUp(rank, from, size > 2 ? 0.02 : 0.05);
  return draw ? Math.max(chance, size > 1.5 ? 0.2 : 0.45) : chance;
}

function checkChance(rank: number): number {
  return 1 - 0.65 * rampUp(rank, 0.7);
}

/** Reweights a range by how likely each hand is to take an action on this board. */
function narrow(
  range: Combo[],
  board: number[],
  chance: (rank: number, draw: boolean) => number,
): { range: Combo[]; frequency: number } {
  const scored = range
    .map((combo) => ({ combo, score: fastScore([combo.a, combo.b, ...board]) }))
    .sort((x, y) => x.score - y.score);
  const total = scored.reduce((sum, item) => sum + item.combo.weight, 0);
  const out: Combo[] = [];
  let below = 0;
  let kept = 0;
  for (let i = 0; i < scored.length; ) {
    let tied = 0;
    let end = i;
    while (end < scored.length && scored[end].score === scored[i].score) {
      tied += scored[end].combo.weight;
      end += 1;
    }
    const rank = (below + tied / 2) / total;
    for (; i < end; i++) {
      const { combo } = scored[i];
      const weight = combo.weight * chance(rank, hasStrongDraw(combo.a, combo.b, board));
      kept += weight;
      out.push({ ...combo, weight });
    }
    below += tied;
  }
  return { range: out, frequency: total > 0 ? kept / total : 0 };
}

/** How much more often than usual this player gives up to a bet. */
function foldHabit(state: GameState, player: Player): number {
  return player.isHuman ? clamp(tendency(state, 'foldToBet'), 0.55, 1.6) : 1;
}

/** Preflop range, then narrowed by every postflop action this opponent has taken. */
function readRange(state: GameState, player: Player, known: Card[]): Combo[] {
  const dead = [...known, ...state.communityCards];
  let range = buildCombos(preflopSets(state, player), dead);
  if (range.length === 0) range = buildCombos([[openRange('BTN', 'lag'), 1]], dead);

  const raises = preflopRaises(state);
  const wasAggressor = raises[raises.length - 1]?.playerId === player.id;
  const board = state.communityCards.map(packCard);
  const folds = foldHabit(state, player);
  const stabs = player.isHuman ? clamp(tendency(state, 'stab'), 0.6, 2) : 1;

  for (const action of state.history) {
    if (action.playerId !== player.id || action.street === 'preflop') continue;
    const seen = board.slice(0, BOARD_SIZE[action.street]);
    if (action.kind === 'check') {
      range = narrow(range, seen, checkChance).range;
    } else if (action.kind === 'call') {
      const pressure = action.facing / Math.max(1, action.pot);
      range = narrow(range, seen, (rank, draw) => callChance(rank, draw, pressure * folds)).range;
    } else if (action.kind === 'bet' || action.kind === 'raise') {
      const size = (action.paid - action.facing) / Math.max(1, action.pot + action.facing);
      const wide = wasAggressor && action.street === 'flop' && action.kind === 'bet';
      const raise = action.kind === 'raise';
      range = narrow(range, seen, (rank, draw) => betChance(rank, draw, size, wide, raise, stabs)).range;
    }
  }
  return range;
}

/** Share of this player's own believable range that their real hand beats. */
function ownRank(state: GameState, me: Player, hero: number[], board: number[]): number {
  const mine = fastScore([...hero, ...board]);
  let below = 0;
  let total = 0;
  for (const combo of readRange(state, me, [])) {
    const score = fastScore([combo.a, combo.b, ...board]);
    total += combo.weight;
    if (score < mine) below += combo.weight;
    else if (score === mine) below += combo.weight / 2;
  }
  return total > 0 ? below / total : 0;
}

/* -------------------------------------- preflop ------------------------------------- */

const CALL_SHARES = [0.02, 0.04, 0.07, 0.11, 0.16, 0.23, 0.32, 0.43, 0.57, 0.75, 0.97];
const edgeEquities = new WeakMap<Set<string>, number[]>();

/** Equity against `jams` of the hands at the edge of each calling range in CALL_SHARES. */
function edgeEquity(jams: Set<string>): number[] {
  let curve = edgeEquities.get(jams);
  if (!curve) {
    const range = buildCombos([[jams, 1]], []);
    curve = CALL_SHARES.map((share) => {
      const reach = Math.max(0.015, share * 0.2);
      const inner = topHands(share - reach);
      const edge = buildCombos([[topHands(share + reach), 1]], []).filter((c) => !inner.has(c.key));
      const tries = 24;
      let equity = 0;
      for (let i = 0; i < tries; i++) {
        const combo = edge[Math.floor(((i + Math.random()) * edge.length) / tries)];
        equity += equityAgainst([combo.a, combo.b], [], [range], 60) / tries;
      }
      return equity;
    });
    // Smooth out sampling noise: a wider range never has a stronger edge.
    for (let i = 1; i < curve.length; i++) curve[i] = Math.min(curve[i], curve[i - 1]);
    edgeEquities.set(jams, curve);
  }
  return curve;
}

/** Share of hands a player calls an all-in with, given the equity they need against it. */
function callShare(jams: Set<string>, price: number): number {
  const curve = edgeEquity(jams);
  if (price >= curve[0]) return 0.01;
  for (let i = 1; i < curve.length; i++) {
    if (price < curve[i]) continue;
    const part = (curve[i - 1] - price) / Math.max(1e-6, curve[i - 1] - curve[i]);
    return CALL_SHARES[i - 1] + part * (CALL_SHARES[i] - CALL_SHARES[i - 1]);
  }
  return 1;
}

/**
 * Value of an open all-in in chips at the current stack, against folding. Players who can
 * be knocked out call less, and busting costs this player more than doubling up pays.
 */
function jamValue(state: GameState, me: Player, chart: Set<string>): number {
  // Opponents know the range that would jam a hand like this one, and call accordingly.
  const factor = [0.35, 0.5, 0.7, 1, 1.25, 1.6, 2, 2.6, 3.3].find((f) =>
    inSet(resize(chart, f), me.holeCards),
  );
  if (!factor) return -Infinity;
  const jams = resize(chart, factor);
  const hero = me.holeCards.map(packCard);
  const fee = nitFee(state, me);
  const cost = feeToPlay(fee);
  const total = me.chips - fee + me.betThisStreet;
  const n = state.players.length;
  const seat = state.players.findIndex((p) => p.id === me.id);
  const foes: Player[] = [];
  for (let i = 1; i < n; i++) {
    const p = state.players[(seat + i) % n];
    if (!p.isFolded && p.holeCards.length > 0) foes.push(p);
  }

  let value = 0;
  let uncalled = 1;
  for (const foe of foes) {
    const stake = Math.min(total, foe.chips + foe.betThisStreet);
    const price = priceOf(
      chipWorth(state, foe, [me]),
      Math.max(0, stake - foe.betThisStreet),
      state.pot + stake - me.betThisStreet,
    );
    const range = buildCombos([[topHands(callShare(jams, price)), 1]], me.holeCards);
    const calls = Math.min(1, range.length / 1225);
    if (calls === 0) continue;
    const equity = equityAgainst(hero, [], [range], 400);
    const worth = chipWorth(state, me, [foe]);
    const win = worth(state.pot + stake - foe.betThisStreet - cost);
    const lose = worth(-(stake - me.betThisStreet) - cost);
    value += uncalled * calls * (equity * win + (1 - equity) * lose);
    uncalled *= 1 - calls;
  }
  return value + uncalled * chipWorth(state, me, foes)(state.pot - cost);
}

/** Above zero when `foes` have more to lose from a clash than this player does. */
function leverage(state: GameState, me: Player, foes: Player[]): number {
  if (foes.length === 0) return 0;
  const edge = foes.reduce(
    (sum, foe) => sum + riskPremium(state, foe, me) - riskPremium(state, me, foe),
    0,
  );
  return edge / foes.length;
}

/** Call, jam or fold by pot odds when a large part of the stack is at stake. */
function playForStack(state: GameState, me: Player, style: Style): ActionResult {
  const call = toCall(state, me);
  const fee = nitFee(state, me);
  if (fee > 0 && me.chips <= fee) return { type: 'fold' };
  const paid = Math.min(call, me.chips - fee);

  // Blinds and limpers still to act are not in the pot yet.
  const entered = liveOpponents(state, me).filter(
    (p) => p.isAllIn || p.betThisStreet >= state.currentBet,
  );
  const behind = liveOpponents(state, me).filter((p) => !p.isAllIn && !p.hasActed).length;
  const ranges = entered.map((p) => readRange(state, p, me.holeCards));
  const equity = equityAgainst(me.holeCards.map(packCard), [], ranges, SAMPLES * 2);

  const pot = potAfterCall(state, me, paid);
  const allIn = paid >= me.chips - fee || entered.every((p) => p.isAllIn);
  const cost = paid + feeToPlay(fee);
  const price = priceOf(chipWorth(state, me, entered), cost, Math.max(0, pot - cost));
  const premium = price - cost / Math.max(1, pot);
  const needed = price + 0.012 * behind + (allIn ? 0.01 : 0.06) - CALL_LEAN[style] / 2;
  if (equity < needed) return { type: 'fold' };

  const left = me.chips - fee - paid;
  if (!allIn && left < pot && equity > 0.45 + premium) return raiseTo(state, me, effectiveTotal(state, me));
  return { type: 'call' };
}

/** Opens wider when the human is one of the last players left and folds blinds too often. */
function stealBoost(state: GameState, me: Player): number {
  const behind = liveOpponents(state, me).filter((p) => !p.hasActed && !p.isAllIn);
  if (behind.length > 2 || !behind.some((p) => p.isHuman)) return 1;
  const boost = clamp(tendency(state, 'foldBlind'), 0.8, 1.6);
  return behind.length === 1 ? boost : 1 + (boost - 1) / 2;
}

function openSize(state: GameState, position: string, depth: number, limpers: number): number {
  const early = position === 'UTG' || position === 'UTG+1' || position === 'SB';
  const base = depth <= 25 ? 2.2 : early ? 3 : 2.5;
  const isolate = limpers > 0 ? Math.max(0, 3 - base) + limpers : 0;
  const outOfPosition = limpers > 0 && (position === 'SB' || isBigBlind(position)) ? 1 : 0;
  return state.bigBlind * (base + isolate + outOfPosition);
}

/**
 * Hands worth paying the nit fee for with a deep stack, or null when any normal hand will do.
 * With few players left the blinds come round too fast to wait for a big hand.
 */
function feeRange(feeBb: number): Set<string> | null {
  if (feeBb >= 6) return rangeSet('JJ+ AKs AKo');
  if (feeBb >= 5) return rangeSet('99+ AQs+ AKo');
  return null;
}

/** True when folding much longer would make this player the next nit. */
function nearNit(state: GameState, me: Player): boolean {
  if (state.nitId === me.id || me.handsIdle < 6) return false;
  const rivals = state.players.filter((p) => p.id !== me.id && p.chips > 0 && p.id !== state.nitId);
  return rivals.length >= 3 && rivals.every((p) => p.handsIdle <= me.handsIdle);
}

function preflop(state: GameState, me: Player, style: Style): ActionResult {
  const hole = me.holeCards;
  const bb = state.bigBlind;
  const position = chartPosition(state, me);
  const raises = preflopRaises(state);
  const facing = toCall(state, me);
  const depth = effectiveTotal(state, me) / bb;
  const fee = nitFee(state, me);
  const worthFee = depth > 13 ? feeRange(fee / bb) : null;
  // A nit who does not wait for a big hand is still a little more careful than usual.
  const care = fee >= bb * 2 ? clamp(1 - (0.1 * fee) / bb, 0.6, 1) : 1;

  if (fee > 0 && (me.chips <= fee || (worthFee && !inSet(worthFee, hole)))) {
    return canCheck(state, me) ? { type: 'check' } : { type: 'fold' };
  }

  if (raises.length === 0) {
    const limpers = state.history.filter((a) => a.kind === 'call').length;
    if (canCheck(state, me)) {
      if (depth <= 13) {
        return holds('66+ A8s+ ATo+ KTs+ KQo', hole)
          ? raiseTo(state, me, effectiveTotal(state, me))
          : { type: 'check' };
      }
      const bluff = (style === 'lag' || style === 'tag') && holds('A5s A4s 76s 65s', hole);
      if (holds(ISO_VALUE, hole) || (bluff && Math.random() < 0.3)) {
        return preflopRaise(state, me, openSize(state, position, depth, limpers));
      }
      return { type: 'check' };
    }

    if (depth <= 13) {
      const jams = pushRange(position, depth, style);
      if (limpers === 0 && icmMatters(state)) {
        const lean = depth <= 6 ? 0 : style === 'nit' ? 0.15 : style === 'lag' ? -0.08 : 0;
        return jamValue(state, me, jams) > lean * bb
          ? raiseTo(state, me, effectiveTotal(state, me))
          : { type: 'fold' };
      }
      const strong = limpers === 0 || holds('55+ A8s+ ATo+ KTs+ KQo QJs', hole);
      return inSet(jams, hole) && strong
        ? raiseTo(state, me, effectiveTotal(state, me))
        : { type: 'fold' };
    }

    // About to become the nit: a slightly loose open is cheaper than the fee later.
    const openStyle: Style = nearNit(state, me) ? (style === 'nit' ? 'tag' : 'lag') : style;
    // Big stacks lean on players who are trying to survive, and those players open less.
    const yetToAct = liveOpponents(state, me).filter((p) => !p.hasActed && !p.isAllIn);
    const pressure = clamp(1 + 2.5 * leverage(state, me, yetToAct), 0.6, 1.5);
    const wantsRaise =
      limpers === 0
        ? inSet(resize(openRange(position, openStyle), stealBoost(state, me) * pressure * care), hole)
        : holds(ISO_VALUE, hole) && inSet(openRange(position, style), hole);
    if (wantsRaise) return preflopRaise(state, me, openSize(state, position, depth, limpers));

    const canLimpBehind = limpers > 0 && depth >= 30 && style !== 'nit' && isLate(position);
    if (canLimpBehind && holds(OVERLIMP, hole)) return { type: 'call' };
    if (style === 'station' && position === 'SB' && inSet(flatRange(position, style), hole)) {
      return { type: 'call' };
    }
    return { type: 'fold' };
  }

  const last = raises[raises.length - 1];
  const raiser = state.players.find((p) => p.id === last.playerId);
  const callers = state.history.filter((a) => a.kind === 'call' && a.facing > bb).length;
  if (raiser?.isAllIn || facing >= me.chips * 0.35) return playForStack(state, me, style);

  if (raises.length === 1) {
    const raiserPosition = raiser ? chartPosition(state, raiser) : 'MP';
    const headsUp = position === 'HUBB';
    const looseness = raiser?.isHuman ? clamp(tendency(state, 'open'), 0.6, 1.8) : 1;
    // Someone who opens far too often gets treated like a button opener from any seat.
    const late = isLate(raiserPosition) || looseness > 1.4;
    const early = !late && raiserPosition !== 'HJ';
    const size = last.to / bb;
    // Only the chips the raiser can lose matter, unless someone else is already in.
    const stake =
      raiser && callers === 0
        ? Math.min(effectiveTotal(state, me), raiser.chips + raiser.betThisStreet)
        : effectiveTotal(state, me);
    const deep = stake / bb;

    const lean = raiser ? leverage(state, me, [raiser]) : 0;
    const danger = raiser ? riskPremium(state, me, raiser) : 0;
    const rejamSize = looseness * care * clamp(1 + 2 * lean - 1.5 * danger, 0.35, 1.3);

    if (deep <= 25 && inSet(resize(rejamRange(deep, late, headsUp), rejamSize), hole)) {
      return raiseTo(state, me, stake);
    }
    if (deep <= 25 && !isBigBlind(position)) {
      const playable = deep > 13 && position !== 'SB' && facing <= bb * 2.6;
      return playable && inSet(shallowFlat(late, style), hole) ? { type: 'call' } : { type: 'fold' };
    }

    const value = inSet(resize(valueThreeBet(late && size <= 4), looseness), hole);
    const bluffRate = style === 'lag' ? 0.65 : style === 'tag' ? 0.4 : 0;
    const bluff =
      deep > 25 &&
      size <= 4 &&
      inSet(bluffThreeBet(position, style), hole) &&
      Math.random() < bluffRate * looseness * clamp(1 + 3 * lean, 0.3, 1.5) * (early ? 0.45 : 1);
    if (value || bluff) {
      const inPosition = !['SB', 'BB', 'HUBB'].includes(position);
      return preflopRaise(state, me, last.to * ((inPosition ? 3 : 4) + callers));
    }

    const flatSize = Math.min(looseness, 1.4) * care * clamp(1 + lean, 0.7, 1);
    const flat = inSet(resize(callingRange(state, me, style), flatSize), hole);
    const cheap = facing <= bb * 3.5;
    const suits = isBigBlind(position) || !early || holds('66+ AJs ATs KQs QJs JTs T9s', hole);
    if (cheap && flat && suits) return { type: 'call' };
    if (style === 'station' && flat && facing <= bb * 6) return { type: 'call' };
    if (!cheap && flat) return playForStack(state, me, style);
    return { type: 'fold' };
  }

  // Heads-up the button opens most hands, so it has to stand up to small 3-bets.
  if (depth <= 30 && position === 'HU' && raises.length === 2) {
    const habit = raiser?.isHuman ? clamp(tendency(state, 'threeBet'), 1, 1.6) : 1;
    if (inSet(resize(rejamRange(25, true, true), habit), hole)) return raiseTo(state, me, effectiveTotal(state, me));
    if (inSet(resize(continueVsThreeBet(style, position).call, habit), hole)) return { type: 'call' };
  }
  if (depth <= 30) return playForStack(state, me, style);

  if (raises.length === 2) {
    const plan = continueVsThreeBet(style, position);
    const opened = raises[0].playerId === me.id;
    const bluffRate = style === 'lag' ? 0.5 : style === 'tag' ? 0.3 : 0;
    const habit = raiser?.isHuman ? clamp(tendency(state, 'threeBet'), 0.5, 2.5) : 1;
    const bluff = opened && holds(FOUR_BET_BLUFF, hole) && Math.random() < bluffRate * habit;
    if (inSet(resize(plan.fourBet, habit), hole) || bluff) return preflopRaise(state, me, last.to * 2.3);
    // Calling a 3-bet cold, with the opener still behind, needs a much stronger hand.
    const callable = opened ? inSet(resize(plan.call, Math.max(1, Math.min(habit, 1.6))), hole) : holds('QQ JJ AKs AKo AQs', hole);
    return callable && facing <= bb * 14 ? { type: 'call' } : { type: 'fold' };
  }

  const danger = raiser ? riskPremium(state, me, raiser) : 0;
  if (holds(danger > 0.12 ? 'KK+' : FIVE_BET, hole)) return raiseTo(state, me, effectiveTotal(state, me));
  if (holds(CALL_FOUR_BET, hole) && facing <= bb * 18) return { type: 'call' };
  return { type: 'fold' };
}

/* ------------------------------------- postflop ------------------------------------- */

/** Last to act among players who can still bet. */
function hasPosition(state: GameState, me: Player): boolean {
  const n = state.players.length;
  for (let i = 0; i < n; i++) {
    const p = state.players[(state.dealerIndex - i + n) % n];
    if (p.id === me.id) return true;
    if (p.holeCards.length > 0 && !p.isFolded && !p.isAllIn) return false;
  }
  return true;
}

/** Bet size as a share of the pot. Small on dry flops, bigger when draws are out there. */
function betSize(street: Street, board: number[]): number {
  const roll = Math.random();
  if (street === 'river') return roll < 0.3 ? 0.4 : roll < 0.75 ? 0.75 : 1.2;
  const suits = [0, 0, 0, 0];
  for (const card of board) suits[card & 3] += 1;
  const ranks = [...new Set(board.map((card) => card >> 2))].sort((a, b) => a - b);
  const connected = ranks.some((rank, i) => i >= 2 && rank - ranks[i - 2] <= 4);
  const wet = Math.max(...suits) >= 2 || connected;
  const small = (wet ? 0.35 : 0.7) - (street === 'turn' ? 0.15 : 0);
  if (roll < small) return 0.33;
  return roll < small + (1 - small) * 0.7 ? 0.7 : 1;
}

/** How much bigger a bet feels to a player whose tournament is on the line. */
function fearOf(state: GameState, player: Player, bettor: Player, bet: number, pot: number): number {
  if (!icmMatters(state)) return 1;
  const lose = Math.min(bet, player.chips);
  return clamp(
    (priceOf(chipWorth(state, player, [bettor]), lose, pot) * (lose + pot)) / Math.max(1, lose),
    1,
    1.5,
  );
}

interface Option {
  action: ActionResult;
  value: number;
}

function best(options: Option[], noise: number): ActionResult {
  let top = options[0];
  let topValue = -Infinity;
  for (const option of options) {
    const value = option.value + (Math.random() - 0.5) * 2 * noise;
    if (value > topValue) {
      top = option;
      topValue = value;
    }
  }
  return top.action;
}

/**
 * Picks the action with the best estimated chip value. Bets are worth the pot when
 * everyone folds, plus the showdown value against the hands that would continue.
 */
function postflop(state: GameState, me: Player, style: Style): ActionResult {
  const hero = me.holeCards.map(packCard);
  const board = state.communityCards.map(packCard);
  const opponents = liveOpponents(state, me);
  const reads = opponents.map((player) => ({ player, range: readRange(state, player, me.holeCards) }));
  const active = reads.filter((read) => !read.player.isAllIn && read.player.chips > 0);
  const allIn = reads.filter((read) => read.player.isAllIn);

  const equity = equityAgainst(hero, board, reads.map((read) => read.range), SAMPLES);
  const pot = state.pot;
  const call = toCall(state, me);
  const fee = nitFee(state, me);
  const owed = feeToPlay(fee);
  const river = state.street === 'river';
  const draw = hasStrongDraw(hero[0], hero[1], board);
  const inPosition = hasPosition(state, me);
  const raises = preflopRaises(state);
  const aggressorId = raises[raises.length - 1]?.playerId;
  const aggressor = aggressorId === me.id;
  const checking = canCheck(state, me);

  const maxInvest = Math.min(
    me.chips - fee,
    Math.max(0, ...active.map(({ player }) => player.chips + player.betThisStreet)) - me.betThisStreet,
  );
  const committed = maxInvest <= call;
  // Out of position, middling hands rarely get to showdown for free.
  let realize = river || committed ? 1 : inPosition ? 0.97 : 0.9;
  // Weak hands without a draw get pushed off their equity on later streets.
  if (!river && !committed && !draw) realize -= clamp(1.5 * (0.42 - equity), 0, 0.3);

  const worth = chipWorth(state, me, opponents);

  const options: Option[] = [];
  if (checking) {
    options.push({ action: { type: 'check' }, value: equity * realize * worth(pot) });
  } else {
    const paid = Math.min(call, me.chips - fee);
    const drawBonus = draw && !river && !committed ? 0.04 : 0;
    const share = Math.min(1, equity * realize + drawBonus);
    options.push({ action: { type: 'fold' }, value: 0 });
    const cost = paid + owed;
    const total = potAfterCall(state, me, paid);
    let value =
      share * worth(total - cost) + (1 - share) * worth(-cost) + CALL_LEAN[style] * pot;
    const premium = priceOf(worth, cost, Math.max(0, total - cost)) - cost / Math.max(1, total);
    // Heads-up, defend the top of our own range so constant bluffing does not pay.
    const pressure = paid / Math.max(1, pot);
    // Huge overbets are almost always the nuts, so ask for a clear edge before calling one.
    if (pressure > 0.67) value -= 0.08 * total;
    if (opponents.length === 1 && fee === 0 && pressure <= 0.6 && style !== 'nit') {
      // Early streets allow more folds: the bettor still has to keep firing to win.
      const slack = draw ? 0 : state.street === 'flop' ? 0.15 : state.street === 'turn' ? 0.1 : 0.05;
      const defends = ownRank(state, me, hero, board) >= pressure + slack + 2 * premium;
      if (defends) value = Math.max(value, 0.04 * pot);
    }
    options.push({ action: { type: 'call' }, value });
  }

  // Leave the betting to the preflop raiser most of the time, so checks keep strong hands.
  const raiserToAct =
    state.street === 'flop' &&
    checking &&
    active.some(({ player }) => player.id === aggressorId && !player.hasActed);
  if (raiserToAct && Math.random() < 0.9) return { type: 'check' };
  if (checking && !river && equity > 0.85 && Math.random() < 0.15) return { type: 'check' };

  const base = pot + call;
  const minInvest = call + state.minRaise;
  // One size for the whole range, picked before looking at the hand, so size gives nothing away.
  const sizes = [checking ? betSize(state.street, board) : Math.random() < 0.6 ? 0.7 : 1.05];
  const invests = new Set<number>();
  if (active.length > 0 && maxInvest > call) {
    for (const size of sizes) {
      let invest = Math.max(minInvest, Math.round(call + base * size));
      // Get the rest in when little would be left, but never overshove a deep stack.
      if (maxInvest - invest < 0.35 * (base + invest)) invest = maxInvest;
      invest = Math.min(invest, maxInvest);
      if (invest > call && invest - call <= base * 1.6) invests.add(invest);
    }
  }

  const streetRate = state.street === 'flop' ? 1 : state.street === 'turn' ? 0.85 : 0.8;
  const roleRate = !checking ? 0.35 : aggressor ? 1 : 0.45;
  const scare = Math.min(...active.map(({ player }) => foldHabit(state, player)), 1.6);
  const mayBluff =
    allIn.length === 0 &&
    Math.random() < BLUFF_RATE[style] * scare * streetRate * roleRate * (draw && !river ? 1.7 : 1);

  for (const invest of invests) {
    const extra = invest - call;
    const pressure = extra / (pot + invest);
    const replies = active.map(({ player, range }) => {
      const fear = player.isHuman ? 1 : fearOf(state, player, me, extra, pot + invest);
      return narrow(range, board, (rank, isDraw) =>
        callChance(rank, isDraw, pressure * fear * foldHabit(state, player)),
      );
    });
    const everyoneFolds = replies.reduce((chance, reply) => chance * (1 - reply.frequency), 1);
    const likeliest = replies.reduce((a, b) => (b.frequency > a.frequency ? b : a));
    const called =
      equityAgainst(hero, board, [likeliest.range, ...allIn.map((read) => read.range)], SAMPLES) -
      0.03 * (active.length - 1);

    const isBluff = called < 0.5;
    // Medium hands gain nothing on the river when only better hands call.
    if (isBluff && river && equity > 0.4) continue;
    if (isBluff && !mayBluff) continue;

    const uncontested = (allIn.length > 0 ? equity : 1) * worth(pot - owed);
    const value =
      everyoneFolds * uncontested +
      (1 - everyoneFolds) *
        (called * worth(pot + extra - owed) + (1 - called) * worth(-invest - owed)) +
      (isBluff ? 0.04 * pot : 0) -
      // Raising a bet runs into the top of their range and can be re-raised.
      (checking || invest >= maxInvest ? 0 : 0.1 * base);
    options.push({ action: raiseTo(state, me, me.betThisStreet + invest), value });
  }

  return best(options, 0.03 * pot);
}

export function decideBotAction(state: GameState, me: Player): ActionResult {
  if (me.holeCards.length < 2) return { type: 'check' };
  const style = styleOf(me.name);
  return state.street === 'preflop' ? preflop(state, me, style) : postflop(state, me, style);
}
