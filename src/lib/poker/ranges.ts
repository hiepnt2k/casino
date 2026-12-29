import type { Card } from './types';
import { RANK_VALUES } from './types';

export type Style = 'nit' | 'tag' | 'lag' | 'station';

const ORDER = '23456789TJQKA';

export function styleOf(name: string): Style {
  if (name === 'IceQueen' || name === 'NitFox') return 'nit';
  if (name === 'BluffKing' || name === 'LagWolf') return 'lag';
  if (name === 'RiverRat') return 'station';
  return 'tag';
}

export function handKey(a: Card, b: Card): string {
  const high = RANK_VALUES[a.rank] >= RANK_VALUES[b.rank] ? a : b;
  const low = high === a ? b : a;
  if (high.rank === low.rank) return `${high.rank}${low.rank}`;
  return `${high.rank}${low.rank}${high.suit === low.suit ? 's' : 'o'}`;
}

function rankIndex(rank: string): number {
  return ORDER.indexOf(rank);
}

function expandToken(token: string): string[] {
  const pairPlus = token.match(/^([2-9TJQKA])\1\+$/);
  if (pairPlus) {
    const from = rankIndex(pairPlus[1]);
    const keys: string[] = [];
    for (let i = from; i < ORDER.length; i++) keys.push(`${ORDER[i]}${ORDER[i]}`);
    return keys;
  }

  const plus = token.match(/^([2-9TJQKA])([2-9TJQKA])([so])\+$/);
  if (plus) {
    const hi = rankIndex(plus[1]);
    const lo = rankIndex(plus[2]);
    const suit = plus[3];
    const keys: string[] = [];
    if (hi - lo === 1) {
      for (let low = lo; low < ORDER.length - 1; low++) {
        keys.push(`${ORDER[low + 1]}${ORDER[low]}${suit}`);
      }
      return keys;
    }
    for (let k = lo; k < hi; k++) keys.push(`${ORDER[hi]}${ORDER[k]}${suit}`);
    return keys;
  }

  const exact = token.match(/^([2-9TJQKA])([2-9TJQKA])([so])?$/);
  if (!exact) return [];
  if (exact[1] === exact[2]) return [`${exact[1]}${exact[2]}`];
  if (!exact[3]) return [];
  const hi = rankIndex(exact[1]) >= rankIndex(exact[2]) ? exact[1] : exact[2];
  const lo = hi === exact[1] ? exact[2] : exact[1];
  return [`${hi}${lo}${exact[3]}`];
}

const cache = new Map<string, Set<string>>();

export function rangeSet(spec: string): Set<string> {
  const hit = cache.get(spec);
  if (hit) return hit;
  const set = new Set<string>();
  for (const token of spec.split(/\s+/)) {
    for (const key of expandToken(token)) set.add(key);
  }
  cache.set(spec, set);
  return set;
}

export function holds(spec: string, hole: Card[]): boolean {
  if (hole.length < 2) return false;
  return rangeSet(spec).has(handKey(hole[0], hole[1]));
}

export function inSet(set: Set<string>, hole: Card[]): boolean {
  if (hole.length < 2) return false;
  return set.has(handKey(hole[0], hole[1]));
}

function union(a: Set<string>, b: Set<string>): Set<string> {
  return new Set([...a, ...b]);
}

function minus(a: Set<string>, b: Set<string>): Set<string> {
  return new Set([...a].filter((key) => !b.has(key)));
}

/** Open charts, about 100bb. HU is the heads-up button, HUBB the heads-up big blind. */
const OPEN_SPEC: Record<string, string> = {
  UTG: '77+ ATs+ AJo+ KQs KJs QJs',
  'UTG+1': '66+ A9s+ ATo+ KTs+ KQo QJs JTs',
  MP: '55+ A8s+ ATo+ KTs+ KJo+ QTs+ JTs T9s',
  LJ: '44+ A5s+ ATo+ K9s+ KJo+ QTs+ J9s+ T9s 98s',
  HJ: '33+ A4s+ A9o+ K9s+ KTo+ Q9s+ J9s+ T8s+ 98s 87s',
  CO: '22+ A2s+ A9o+ A5o K8s+ KTo+ Q9s+ QJo J9s+ T8s+ 97s 86s 87s 76s',
  BTN: '22+ A2s+ A2o+ K5s+ K9o+ Q8s+ Q9o+ J8s+ JTo T8s+ 97s+ 86s+ 76s 65s 54s',
  SB: '22+ A2s+ A7o+ A5o K8s+ KTo+ Q9s+ QJo J9s+ T8s+ 97s+ 86s+ 76s 65s 54s',
  HU: '22+ A2s+ A2o+ K2s+ K5o+ Q4s+ Q8o+ J6s+ J8o+ T6s+ T8o+ 95s+ 97o+ 85s+ 87o 74s+ 76o 64s+ 53s+ 43s',
};

const WIDER: Record<string, string> = {
  UTG: 'UTG+1',
  'UTG+1': 'MP',
  MP: 'LJ',
  LJ: 'HJ',
  HJ: 'CO',
  CO: 'BTN',
  BTN: 'BTN',
  SB: 'BTN',
  HU: 'HU',
};

/** Nits play the chart of a seat about two spots earlier. */
const TIGHTER: Record<string, string> = {
  LJ: 'UTG+1',
  HJ: 'UTG+1',
  CO: 'MP',
  BTN: 'HJ',
  SB: 'LJ',
  HU: 'CO',
};

/** First-in all-in charts for roughly 7-13bb, close to equilibrium. */
const PUSH_SPEC: Record<string, string> = {
  UTG: '66+ A9s+ AJo+ KTs+ KQo QJs',
  'UTG+1': '55+ A8s+ ATo+ KTs+ KQo QTs+ JTs',
  MP: '44+ A7s+ A5s ATo+ KTs+ KQo QTs+ JTs T9s',
  LJ: '33+ A3s+ A9o+ K9s+ KJo+ Q9s+ QJo J9s+ T9s',
  HJ: '22+ A2s+ A8o+ K8s+ KTo+ Q9s+ QJo J9s+ T8s+ 98s',
  CO: '22+ A2s+ A5o+ K6s+ KTo+ Q8s+ QTo+ J8s+ JTo T8s+ 97s+ 87s',
  BTN: '22+ A2s+ A2o+ K2s+ K7o+ Q5s+ Q9o+ J7s+ J9o+ T7s+ T9o 97s+ 86s+ 76s 65s',
  SB: '22+ A2s+ A2o+ K2s+ K4o+ Q2s+ Q8o+ J4s+ J8o+ T6s+ T8o+ 95s+ 98o 85s+ 87o 75s+ 64s+ 54s',
};

const NIT_OPEN = '88+ AJs+ AQo+ KQs';
const VALUE_3BET = 'QQ+ AKs AKo AQs';
const VALUE_3BET_LATE = 'TT+ AJs+ AQo+ KQs';
const FLAT = '22+ A2s+ ATs+ AJo+ KTs+ KQo QTs+ JTs T9s 98s 87s 76s';
const DEFEND = '22+ A2s+ A7o+ K8s+ KTo+ Q9s+ QJo J9s+ T8s+ 97s+ 87s 76s 65s 54s';
const DEFEND_HU =
  '22+ A2s+ A2o+ K2s+ K7o+ Q5s+ Q9o+ J7s+ J9o+ T7s+ T9o 96s+ 98o 86s+ 75s+ 64s+ 54s';
const STATION_CALL = '22+ A2s+ A5o+ K6s+ K9o+ Q8s+ Q9o+ J8s+ T8s+ 97s 86s 76s 65s 54s';

const LATE = new Set(['CO', 'BTN', 'SB', 'HU']);

export function isLate(position: string): boolean {
  return LATE.has(position);
}

export function openRange(position: string, style: Style): Set<string> {
  const base = rangeSet(OPEN_SPEC[position] ?? OPEN_SPEC.MP);
  if (style === 'lag') return union(base, rangeSet(OPEN_SPEC[WIDER[position] ?? 'BTN']));
  if (style === 'nit') return rangeSet(OPEN_SPEC[TIGHTER[position]] ?? NIT_OPEN);
  return base;
}

/** Hands to move all-in with when folded to at this depth. */
export function pushRange(position: string, depthBb: number): Set<string> {
  const seat = position === 'HU' ? 'SB' : PUSH_SPEC[position] ? position : 'MP';
  if (depthBb > 7 || seat === 'SB') return rangeSet(PUSH_SPEC[seat]);
  return rangeSet(PUSH_SPEC[seat === 'BTN' ? 'SB' : WIDER[seat]]);
}

/** Hands to re-raise all-in over one open when too short to flat. */
export function rejamRange(depthBb: number, late: boolean): Set<string> {
  if (depthBb <= 13) {
    return rangeSet(late ? '44+ A7s+ A5s A9o+ KTs+ KQo QJs' : '77+ ATs+ AJo+ KQs');
  }
  return rangeSet(late ? '77+ ATs+ A5s AJo+ KQs' : '99+ AQs+ AKo');
}

/** What an opponent holds after putting in a very large preflop raise. */
export function bigRaiseRange(position: string, sizeBb: number, raiseIndex: number): Set<string> {
  if (raiseIndex === 0) {
    if (sizeBb <= 13) return pushRange(position, sizeBb);
    if (sizeBb <= 25) return rangeSet('55+ A8s+ A5s ATo+ KTs+ KQo QJs JTs');
    return rangeSet('88+ ATs+ AJo+ KQs');
  }
  if (sizeBb <= 13) return rangeSet('66+ A8s+ ATo+ KTs+ KQo');
  if (sizeBb <= 25) return rangeSet('88+ ATs+ AJo+ KQs');
  if (sizeBb <= 50) return rangeSet('TT+ AQs+ AQo+');
  return rangeSet('QQ+ AKs AKo');
}

export function valueThreeBet(late = false): Set<string> {
  return rangeSet(late ? VALUE_3BET_LATE : VALUE_3BET);
}

export function bluffThreeBet(position: string, style: Style): Set<string> {
  if (style === 'nit' || style === 'station') return new Set();
  const inPosition = position === 'BTN' || position === 'CO' || position === 'HJ';
  const core = inPosition ? 'A5s A4s A3s 76s 65s KJo' : 'A5s A4s';
  if (style === 'lag') return rangeSet(`${core} A2s 54s QJs JTs`);
  return rangeSet(core);
}

/** Hands that just call one raise. The strongest hands re-raise instead, so they are left out. */
export function flatRange(position: string, style: Style): Set<string> {
  let base: Set<string>;
  if (style === 'station') base = rangeSet(STATION_CALL);
  else if (position === 'HUBB') base = rangeSet(style === 'nit' ? DEFEND : DEFEND_HU);
  else if (style === 'nit') {
    base = rangeSet(position === 'BB' ? '55+ A9s+ AJo+ KTs+ KQo QTs+ JTs T9s' : '77+ AQs AJs KQs QJs');
  } else if (position === 'BB') base = rangeSet(DEFEND);
  else if (style === 'lag') base = union(rangeSet(FLAT), rangeSet('A5o K9s 65s 54s T8s'));
  else base = rangeSet(FLAT);
  return minus(base, rangeSet(VALUE_3BET));
}

/** Any hand a big blind may check with: everything that would not have raised. */
export function checkedBlindRange(): Set<string> {
  const all: string[] = [];
  for (let i = 0; i < ORDER.length; i++) {
    for (let j = 0; j <= i; j++) {
      if (i === j) all.push(`${ORDER[i]}${ORDER[i]}`);
      else all.push(`${ORDER[i]}${ORDER[j]}s`, `${ORDER[i]}${ORDER[j]}o`);
    }
  }
  return minus(new Set(all), rangeSet(ISO_VALUE));
}

/** Raised for value over limpers from any seat. */
export const ISO_VALUE = '99+ ATs+ AJo+ KJs+ KQo';
export const OVERLIMP = '22+ A2s+ KTs+ QTs+ JTs T9s 98s 87s 76s 65s';

/** Response to a 3-bet, with extra 4-bet bluffs mixed in by the caller. */
export function continueVsThreeBet(style: Style): { fourBet: Set<string>; call: Set<string> } {
  if (style === 'nit') {
    return { fourBet: rangeSet('KK+ AKs'), call: rangeSet('QQ JJ TT AKo AQs AJs KQs') };
  }
  if (style === 'lag') {
    return {
      fourBet: rangeSet('QQ+ AKs AKo'),
      call: rangeSet('JJ TT 99 88 77 AQs AQo AJs ATs KQs KJs QJs JTs T9s 98s'),
    };
  }
  if (style === 'station') {
    return {
      fourBet: rangeSet('KK+'),
      call: rangeSet('QQ JJ TT 99 88 77 66 AKs AKo AQs AQo AJs ATs KQs KJs KQo QJs JTs T9s'),
    };
  }
  return {
    fourBet: rangeSet('KK+ AKs'),
    call: rangeSet('QQ JJ TT 99 88 AKo AQs AQo AJs ATs KQs KJs QJs JTs T9s'),
  };
}

export const FOUR_BET_BLUFF = 'A5s A4s';
/** Facing a 4-bet or more. */
export const FIVE_BET = 'KK+ AKs';
export const CALL_FOUR_BET = 'QQ JJ AKo AQs';
