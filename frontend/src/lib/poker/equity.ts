import type { Card } from './types';

/** Cards are packed as rank * 4 + suit (rank 0 = deuce) so simulation stays cheap. */
export interface Combo {
  a: number;
  b: number;
  key: string;
  weight: number;
}

const RANKS = '23456789TJQKA';
const SUITS = ['hearts', 'diamonds', 'clubs', 'spades'];

export function packCard(card: Card): number {
  return RANKS.indexOf(card.rank) * 4 + SUITS.indexOf(card.suit);
}

/** Top rank of the best straight in a 13-bit rank mask, or -1. */
function straightTop(mask: number): number {
  for (let top = 12; top >= 4; top--) {
    if (((mask >> (top - 4)) & 31) === 31) return top;
  }
  return (mask & 0x100f) === 0x100f ? 3 : -1;
}

/** Packs the `count` highest ranks of a mask into 4-bit kickers. */
function topRanks(mask: number, count: number): number {
  let out = 0;
  let left = count;
  for (let rank = 12; rank >= 0 && left > 0; rank--) {
    if (mask & (1 << rank)) {
      out = (out << 4) | rank;
      left -= 1;
    }
  }
  return left > 0 ? out << (4 * left) : out;
}

const counts = new Int8Array(13);
const suitMasks = new Int32Array(4);
const suitCounts = new Int8Array(4);

/** Score of the best five cards out of five to seven. Higher wins, equal ties. */
export function fastScore(cards: ArrayLike<number>, length = cards.length): number {
  counts.fill(0);
  suitMasks.fill(0);
  suitCounts.fill(0);
  let mask = 0;
  for (let i = 0; i < length; i++) {
    const rank = cards[i] >> 2;
    const suit = cards[i] & 3;
    counts[rank] += 1;
    suitCounts[suit] += 1;
    suitMasks[suit] |= 1 << rank;
    mask |= 1 << rank;
  }

  let flush = 0;
  for (let suit = 0; suit < 4; suit++) if (suitCounts[suit] >= 5) flush = suitMasks[suit];
  if (flush) {
    const top = straightTop(flush);
    if (top >= 0) return (8 << 20) | top;
  }

  let quad = -1;
  let trips = -1;
  let pair = -1;
  let secondPair = -1;
  for (let rank = 12; rank >= 0; rank--) {
    const count = counts[rank];
    if (count === 4) quad = Math.max(quad, rank);
    else if (count === 3 && trips < 0) trips = rank;
    else if (count >= 2) {
      if (pair < 0) pair = rank;
      else if (secondPair < 0) secondPair = rank;
    }
  }

  if (quad >= 0) return (7 << 20) | (quad << 4) | topRanks(mask & ~(1 << quad), 1);
  if (trips >= 0 && pair >= 0) return (6 << 20) | (trips << 4) | pair;
  if (flush) return (5 << 20) | topRanks(flush, 5);
  const straight = straightTop(mask);
  if (straight >= 0) return (4 << 20) | straight;
  if (trips >= 0) return (3 << 20) | (trips << 8) | topRanks(mask & ~(1 << trips), 2);
  if (secondPair >= 0) {
    const rest = mask & ~(1 << pair) & ~(1 << secondPair);
    return (2 << 20) | (pair << 8) | (secondPair << 4) | topRanks(rest, 1);
  }
  if (pair >= 0) return (1 << 20) | (pair << 12) | topRanks(mask & ~(1 << pair), 3);
  return topRanks(mask, 5);
}

/** Flush draw or open-ended straight draw that uses at least one hole card. */
export function hasStrongDraw(a: number, b: number, board: number[]): boolean {
  if (board.length < 3 || board.length > 4) return false;
  for (const suit of new Set([a & 3, b & 3])) {
    let total = ((a & 3) === suit ? 1 : 0) + ((b & 3) === suit ? 1 : 0);
    for (const card of board) if ((card & 3) === suit) total += 1;
    if (total === 4) return true;
  }
  let boardMask = 0;
  for (const card of board) boardMask |= 1 << (card >> 2);
  const mask = boardMask | (1 << (a >> 2)) | (1 << (b >> 2));
  if (straightTop(mask) >= 0) return false;
  let outs = 0;
  for (let rank = 0; rank < 13; rank++) {
    const bit = 1 << rank;
    if (straightTop(mask | bit) >= 0 && straightTop(boardMask | bit) < 0) outs += 1;
  }
  return outs >= 2;
}

function pick(range: Combo[], cumulative: Float64Array): Combo {
  const target = Math.random() * cumulative[cumulative.length - 1];
  let low = 0;
  let high = cumulative.length - 1;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (cumulative[mid] > target) high = mid;
    else low = mid + 1;
  }
  return range[low];
}

/** Share of the pot hero wins on average against weighted opponent ranges. */
export function equityAgainst(
  hero: number[],
  board: number[],
  ranges: Combo[][],
  samples: number,
): number {
  if (ranges.length === 0) return 1;

  // One opponent on the river has few enough hands to count exactly.
  if (ranges.length === 1 && board.length === 5) {
    const mine = fastScore([...hero, ...board]);
    let won = 0;
    let total = 0;
    for (const combo of ranges[0]) {
      const theirs = fastScore([combo.a, combo.b, ...board]);
      total += combo.weight;
      if (mine > theirs) won += combo.weight;
      else if (mine === theirs) won += combo.weight / 2;
    }
    return total > 0 ? won / total : 0.5;
  }

  const cumulative = ranges.map((range) => {
    const sums = new Float64Array(range.length);
    let sum = 0;
    range.forEach((combo, i) => {
      sum += combo.weight;
      sums[i] = sum;
    });
    return sums;
  });

  const used = new Uint8Array(52);
  const cards = new Int8Array(7);
  const need = 5 - board.length;
  let won = 0;
  let done = 0;
  for (let attempt = 0; attempt < samples * 4 && done < samples; attempt++) {
    used.fill(0);
    for (const card of hero) used[card] = 1;
    for (const card of board) used[card] = 1;

    const held: Combo[] = [];
    for (let i = 0; i < ranges.length; i++) {
      const combo = pick(ranges[i], cumulative[i]);
      if (used[combo.a] || used[combo.b]) break;
      used[combo.a] = 1;
      used[combo.b] = 1;
      held.push(combo);
    }
    // Two opponents drew the same card: redraw everyone so ranges stay unbiased.
    if (held.length < ranges.length) continue;

    for (let i = 0; i < board.length; i++) cards[2 + i] = board[i];
    for (let i = 0; i < need; i++) {
      let card = Math.floor(Math.random() * 52);
      while (used[card]) card = Math.floor(Math.random() * 52);
      used[card] = 1;
      cards[2 + board.length + i] = card;
    }

    cards[0] = hero[0];
    cards[1] = hero[1];
    const mine = fastScore(cards);
    let split = 1;
    for (const combo of held) {
      cards[0] = combo.a;
      cards[1] = combo.b;
      const theirs = fastScore(cards);
      if (theirs > mine) {
        split = 0;
        break;
      }
      if (theirs === mine) split += 1;
    }
    if (split > 0) won += 1 / split;
    done += 1;
  }
  return done > 0 ? won / done : 0.5;
}
