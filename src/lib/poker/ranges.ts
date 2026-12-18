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

function intersect(a: Set<string>, b: Set<string>): Set<string> {
  const out = new Set<string>();
  for (const key of a) if (b.has(key)) out.add(key);
  return out;
}

/** 9-max open charts, about 100bb. */
const OPEN_SPEC: Record<string, string> = {
  UTG: '77+ ATs+ AJo+ KQs KJs QJs AQo',
  'UTG+1': '66+ A9s+ ATo+ KTs+ KQo QJs JTs',
  MP: '55+ A8s+ ATo+ KTs+ KJo+ QTs+ JTs T9s',
  LJ: '44+ A5s+ ATo+ K9s+ KJo+ QTs+ J9s+ T9s 98s',
  HJ: '33+ A4s+ A9o+ K9s+ KTo+ Q9s+ J9s+ T8s+ 98s 87s',
  CO: '22+ A2s+ A9o+ A5o K8s+ KTo+ Q9s+ J9s+ T8s+ 97s 86s 87s 76s',
  BTN: '22+ A2s+ A2o+ K5s+ K9o+ Q8s+ Q9o+ J8s+ T8s+ 97s+ 86s+ 76s 65s 54s',
  SB: '55+ A9s+ ATo+ KTs+ KJo+ QJs JTs T9s 98s',
  BB: '22+ A2s+ A8o+ K9s+ KTo+ Q9s+ J9s+ T8s+ 98s 87s 76s',
};

const WIDER: Record<string, string> = {
  UTG: 'UTG+1',
  'UTG+1': 'MP',
  MP: 'LJ',
  LJ: 'HJ',
  HJ: 'CO',
  CO: 'BTN',
  BTN: 'BTN',
  SB: 'CO',
  BB: 'BTN',
};

const PREMIUM = '77+ ATs+ AJo+ KQs AQo';
const VALUE_3BET = 'QQ+ AKs AKo AQs';
const FLAT = '22+ A2s+ ATs+ AJo+ KTs+ KQo QTs+ JTs T9s 98s 87s 76s';
const DEFEND = '22+ A2s+ A7o+ K8s+ KTo+ Q9s+ J9s+ T8s+ 98s 87s 76s 65s';
const STATION_CALL = '22+ A2s+ A5o+ K6s+ K9o+ Q8s+ Q9o+ J8s+ T8s+ 97s 86s 76s 65s 54s';

export function openRange(position: string, style: Style): Set<string> {
  const spec = OPEN_SPEC[position] ?? OPEN_SPEC.MP;
  const base = rangeSet(spec);
  if (style === 'lag') {
    const wider = rangeSet(OPEN_SPEC[WIDER[position] ?? 'BTN'] ?? spec);
    return union(base, wider);
  }
  if (style === 'nit') return intersect(base, rangeSet(PREMIUM));
  return base;
}

export function valueThreeBet(): Set<string> {
  return rangeSet(VALUE_3BET);
}

export function bluffThreeBet(position: string, style: Style): Set<string> {
  if (style === 'nit' || style === 'station') return new Set();
  const inPosition = position === 'BTN' || position === 'CO' || position === 'HJ';
  const core = inPosition ? 'A5s A4s A3s 76s 65s KQo' : 'A5s A4s';
  if (style === 'lag') return rangeSet(`${core} A2s 54s QJs JTs`);
  return rangeSet(core);
}

export function flatRange(position: string, style: Style): Set<string> {
  if (style === 'station') return rangeSet(STATION_CALL);
  if (style === 'nit') {
    return rangeSet(position === 'BB' ? '77+ ATs+ AJo+ KQs QJs JTs' : '99+ AQs AJs KQs QJs');
  }
  if (position === 'BB') return rangeSet(DEFEND);
  const base = rangeSet(FLAT);
  if (style === 'lag') return union(base, rangeSet('A5o K9s 65s 54s T8s'));
  return base;
}

export function aggressorRange(
  position: string,
  style: Style,
  raises: number,
  theirs: number,
): Set<string> {
  if (raises >= 3 || theirs >= 2) return continueVsThreeBet(style).fourBet;
  if (raises === 2) return union(valueThreeBet(), bluffThreeBet(position, style));
  return openRange(position, style);
}

export function continueVsThreeBet(style: Style): { fourBet: Set<string>; call: Set<string> } {
  if (style === 'nit') {
    return { fourBet: rangeSet('KK+ AKs'), call: rangeSet('QQ AKo') };
  }
  if (style === 'lag') {
    return { fourBet: rangeSet('QQ+ AKs AKo AQs'), call: rangeSet('JJ TT KQs AJs') };
  }
  if (style === 'station') {
    return { fourBet: rangeSet('KK+'), call: rangeSet('QQ+ AKs AKo AQs JJ TT KQs') };
  }
  return { fourBet: rangeSet('KK+ AKs'), call: rangeSet('QQ JJ AKo AQs') };
}
