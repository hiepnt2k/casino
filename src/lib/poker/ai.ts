import type { ActionResult, Card, GameState, Player } from './types';
import { cardKey, createDeck, removeCards } from './deck';
import { evaluateHand } from './handEvaluator';
import { seatRole } from './gameEngine';
import {
  aggressorRange,
  bluffThreeBet,
  continueVsThreeBet,
  flatRange,
  handKey,
  holds,
  inSet,
  openRange,
  styleOf,
  valueThreeBet,
  type Style,
} from './ranges';

const RANKS = '23456789TJQKA';

function seatIndex(state: GameState, player: Player): number {
  return state.players.findIndex((p) => p.id === player.id);
}

function positionOf(state: GameState, player: Player): string {
  return seatRole(state, seatIndex(state, player)) ?? 'MP';
}

function toCall(state: GameState, me: Player): number {
  return Math.max(0, Math.min(state.currentBet - me.betThisStreet, me.chips));
}

function canCheck(state: GameState, me: Player): boolean {
  return state.currentBet <= me.betThisStreet;
}

function preflopRaises(state: GameState) {
  return (state.history ?? []).filter(
    (action) => action.street === 'preflop' && (action.kind === 'raise' || action.kind === 'bet'),
  );
}

function acted(state: GameState, playerId: number, kind: 'call' | 'raise' | 'bet' | 'check') {
  return (state.history ?? []).some(
    (action) => action.playerId === playerId && action.street === 'preflop' && action.kind === kind,
  );
}

/** Extra chips to put in so the street total becomes `target`, or a legal min-raise. */
function invest(state: GameState, me: Player, targetTotal: number): ActionResult {
  const call = toCall(state, me);
  if (me.chips <= call) return call > 0 ? { type: 'call' } : { type: 'check' };

  let extra = Math.max(0, Math.round(targetTotal) - me.betThisStreet);
  const minExtra = state.currentBet + state.minRaise - me.betThisStreet;
  if (extra < minExtra) extra = minExtra;
  extra = Math.min(extra, me.chips);
  if (extra <= call) return call > 0 ? { type: 'call' } : { type: 'check' };
  return { type: 'raise', amount: extra };
}

function betFraction(state: GameState, me: Player, fraction: number): ActionResult {
  const call = toCall(state, me);
  const pot = state.pot + call;
  const extra = call + Math.round(pot * fraction);
  return invest(state, me, me.betThisStreet + extra);
}

function openSize(position: string, bb: number): number {
  if (position === 'UTG' || position === 'UTG+1' || position === 'SB') return bb * 3;
  if (position === 'BTN' || position === 'CO') return Math.round(bb * 2.5);
  return Math.round(bb * 2.5);
}

function threeBetSize(state: GameState, position: string): number {
  const inPosition = position === 'BTN' || position === 'CO' || position === 'HJ';
  return state.currentBet * (inPosition ? 3 : 4);
}

function boardWetness(cards: Card[]): number {
  if (cards.length < 3) return 0;
  const suitCount = new Map<string, number>();
  for (const card of cards) suitCount.set(card.suit, (suitCount.get(card.suit) ?? 0) + 1);
  const maxSuit = Math.max(...suitCount.values());
  const unique = [...new Set(cards.map((card) => RANKS.indexOf(card.rank)))].sort((a, b) => a - b);
  let connected = 0;
  for (let i = 1; i < unique.length; i++) {
    if (unique[i] - unique[i - 1] <= 2) connected += 1;
  }
  let wet = 0;
  if (maxSuit >= 3) wet += 0.5;
  else if (maxSuit === 2) wet += 0.22;
  wet += Math.min(0.4, connected * 0.12);
  const paired = cards.length !== unique.length;
  if (paired) wet -= 0.12;
  return Math.max(0, Math.min(1, wet));
}

function hasNutBlocker(hole: Card[], board: Card[]): boolean {
  const suitCount = new Map<string, number>();
  for (const card of board) suitCount.set(card.suit, (suitCount.get(card.suit) ?? 0) + 1);
  for (const [suit, count] of suitCount) {
    if (count < 3) continue;
    const heroSuited = hole.filter((card) => card.suit === suit);
    if (heroSuited.length === 1 && heroSuited[0].rank === 'A') return true;
  }
  return false;
}

function combosFor(range: Set<string>, dead: Card[]): Card[][] {
  const deck = removeCards(createDeck(), dead);
  const out: Card[][] = [];
  for (let i = 0; i < deck.length; i++) {
    for (let j = i + 1; j < deck.length; j++) {
      if (range.has(handKey(deck[i], deck[j]))) out.push([deck[i], deck[j]]);
    }
  }
  return out;
}

function rangeForOpponent(state: GameState, player: Player): Set<string> {
  const style = player.isHuman ? 'tag' : styleOf(player.name);
  const position = positionOf(state, player);
  const raises = preflopRaises(state);
  const last = raises[raises.length - 1];
  const theirs = raises.filter((action) => action.playerId === player.id);

  if (theirs.length > 0 && last?.playerId === player.id) {
    return aggressorRange(position, style, raises.length, theirs.length);
  }
  if (raises.length >= 2 && acted(state, player.id, 'call')) {
    return continueVsThreeBet(style).call;
  }
  if (acted(state, player.id, 'call') || position === 'BB') {
    return flatRange(position, style);
  }
  return openRange(position, style);
}

function pickCombo(combos: Card[][], used: Set<string>): Card[] | null {
  if (combos.length === 0) return null;
  for (let attempt = 0; attempt < 16; attempt++) {
    const combo = combos[Math.floor(Math.random() * combos.length)];
    const a = cardKey(combo[0]);
    const b = cardKey(combo[1]);
    if (!used.has(a) && !used.has(b)) return combo;
  }
  return null;
}

/**
 * Equity versus the hands opponents can actually hold given how the hand was played.
 * Random cards are only a fallback when a range has no live combos.
 */
function equityVsRanges(state: GameState, me: Player): number {
  const opps = state.players.filter((p) => p.id !== me.id && !p.isFolded && p.holeCards.length > 0);
  if (opps.length === 0) return 1;
  const dead = [...me.holeCards, ...state.communityCards];
  const buckets = opps.map((player) => {
    const ranged = combosFor(rangeForOpponent(state, player), dead);
    return ranged.length > 0 ? ranged : combosFor(openRange('BTN', 'lag'), dead);
  });
  const samples = opps.length >= 4 ? 18 : 28;
  const need = 5 - state.communityCards.length;
  let wins = 0;
  let ties = 0;

  for (let sample = 0; sample < samples; sample++) {
    const used = new Set(dead.map(cardKey));
    const board = [...state.communityCards];
    const deck = removeCards(createDeck(), [...dead]);
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    let cursor = 0;
    for (let i = 0; i < need; i++) {
      board.push(deck[cursor]);
      used.add(cardKey(deck[cursor]));
      cursor += 1;
    }

    const mine = evaluateHand([...me.holeCards, ...board]).score;
    let best = -1;
    let tied = 0;
    for (const bucket of buckets) {
      const combo = pickCombo(bucket, used);
      if (!combo) continue;
      used.add(cardKey(combo[0]));
      used.add(cardKey(combo[1]));
      const score = evaluateHand([...combo, ...board]).score;
      if (score > best) {
        best = score;
        tied = 1;
      } else if (score === best) {
        tied += 1;
      }
    }
    if (best < 0 || mine > best) wins += 1;
    else if (mine === best) ties += 1 / (tied + 1);
  }

  return (wins + ties) / samples;
}

function preflop(state: GameState, me: Player, style: Style, position: string): ActionResult {
  const hole = me.holeCards;
  const raises = preflopRaises(state);
  const facing = toCall(state, me);
  const bb = state.bigBlind;
  const opening = inSet(openRange(position, style), hole);
  const value = inSet(valueThreeBet(), hole);
  const bluff = inSet(bluffThreeBet(position, style), hole);
  const flat = inSet(flatRange(position, style), hole);

  if (canCheck(state, me)) {
    if (opening && position === 'BB' && Math.random() < (style === 'nit' ? 0.35 : 0.6)) {
      return invest(state, me, openSize(position, bb));
    }
    return { type: 'check' };
  }

  if (raises.length === 0) {
    if (opening) return invest(state, me, openSize(position, bb));
    if (style === 'station' && position === 'SB' && flat && facing <= bb) return { type: 'call' };
    return { type: 'fold' };
  }

  if (raises.length === 1) {
    const opener = state.players.find((player) => player.id === raises[0].playerId);
    const openerPos = opener ? positionOf(state, opener) : 'MP';
    const early = openerPos === 'UTG' || openerPos === 'UTG+1' || openerPos === 'MP' || openerPos === 'LJ';
    const bluffFreq = style === 'lag' ? 0.65 : style === 'tag' ? 0.4 : 0;
    if (value || (bluff && Math.random() < bluffFreq * (early ? 0.45 : 1))) {
      return invest(state, me, threeBetSize(state, position));
    }
    const priceOk = facing <= bb * (position === 'BB' ? 4 : 3.5);
    const tight = holds('77+ AJs ATs KQs QJs JTs T9s', hole);
    const canFlat = !value && priceOk && (early ? position === 'BB' ? holds('77+ ATs+ AJo+ KQs QJs JTs', hole) : tight : flat);
    if (canFlat) return { type: 'call' };
    if (style === 'station' && flat && facing <= bb * 6) return { type: 'call' };
    return { type: 'fold' };
  }

  const plan = continueVsThreeBet(style);
  if (inSet(plan.fourBet, hole)) {
    if (me.chips < bb * 40) return invest(state, me, me.betThisStreet + me.chips);
    return invest(state, me, state.currentBet * 2.4);
  }
  if (inSet(plan.call, hole) && facing <= bb * 14) return { type: 'call' };
  return { type: 'fold' };
}

function postflop(state: GameState, me: Player, style: Style, position: string): ActionResult {
  const equity = equityVsRanges(state, me);
  const call = toCall(state, me);
  const odds = call <= 0 ? 0 : call / (state.pot + call);
  const wet = boardWetness(state.communityCards);
  const raises = preflopRaises(state);
  const aggressor = raises.length > 0 && raises[raises.length - 1].playerId === me.id;
  const inPosition = position === 'BTN' || position === 'CO' || position === 'HJ';
  const slack = style === 'station' ? -0.1 : style === 'nit' ? 0.04 : style === 'lag' ? -0.02 : 0;
  const spr = me.chips / Math.max(1, state.pot);

  if (canCheck(state, me)) {
    const cbetSize = wet > 0.45 ? 0.66 : 0.33;
    if (equity >= (style === 'nit' ? 0.7 : 0.6)) {
      return betFraction(state, me, wet > 0.45 ? 0.75 : 0.66);
    }
    if (aggressor && state.street === 'flop') {
      const freq = style === 'nit' ? 0.45 : style === 'lag' ? 0.85 : style === 'station' ? 0.35 : 0.7;
      if (equity >= 0.4 || Math.random() < freq * (wet > 0.55 ? 0.65 : 1)) {
        return betFraction(state, me, cbetSize);
      }
    }
    if (state.street === 'turn' && aggressor && equity >= 0.48 && style !== 'station') {
      return betFraction(state, me, wet > 0.5 ? 0.7 : 0.55);
    }
    if (state.street === 'river' && equity >= 0.64) {
      return betFraction(state, me, inPosition ? 0.66 : 0.75);
    }
    if (
      state.street === 'river' &&
      equity < 0.35 &&
      hasNutBlocker(me.holeCards, state.communityCards) &&
      style !== 'nit' &&
      style !== 'station' &&
      Math.random() < (style === 'lag' ? 0.4 : 0.22)
    ) {
      return betFraction(state, me, 0.66);
    }
    return { type: 'check' };
  }

  if (equity >= 0.78 && me.chips > call && (spr < 2.2 || equity >= 0.86)) {
    return invest(state, me, me.betThisStreet + me.chips);
  }
  if (equity >= 0.7 && me.chips > call * 2 && style !== 'station') {
    return betFraction(state, me, 0.8);
  }

  const riverFloor = style === 'station' ? 0.28 : style === 'nit' ? 0.46 : 0.38;
  const pricedIn = equity >= odds + slack;
  if (state.street === 'river') {
    if (equity >= riverFloor && pricedIn) return { type: 'call' };
    return { type: 'fold' };
  }
  if (pricedIn && equity >= (style === 'nit' ? 0.34 : 0.28)) return { type: 'call' };
  if (style === 'station' && equity >= 0.22 && call <= state.pot * 0.6) return { type: 'call' };
  return { type: 'fold' };
}

export function decideBotAction(state: GameState, me: Player): ActionResult {
  if (me.holeCards.length < 2) return { type: 'check' };
  const style = styleOf(me.name);
  const position = positionOf(state, me);
  if (state.street === 'preflop') return preflop(state, me, style, position);
  return postflop(state, me, style, position);
}
