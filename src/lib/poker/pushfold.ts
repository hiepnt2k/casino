/**
 * First-in all-in charts, solved for chips with equal stacks and no antes.
 *
 * Each string covers the 13x13 grid from AA to 22, suited hands above the diagonal.
 * A digit is the 1-based index (hex) into DEPTHS of the deepest stack that still jams
 * the hand, and 0 means never.
 */
const DEPTHS = [2, 3, 4, 5, 6, 7, 8, 10, 12, 15, 20, 25];

const JAM: Record<string, string> = {
  SB:
    'cccccccccccccccccccccccbaacccccccccb999cccccccca9987ccccccccb9965cbccccccc9633ca98abccca611ca87789ccb911ca754348cca61c97532216ca91c964211111c80c9642100000c0c85321000000c',
  BTN:
    'ccccccccbccbbccccccb8a8765cccccc9644322cbccccb622200ccaaccb820000b7545cc900000a63222cb70000a522000c80000a4200000c6000a42000000c0009420000000c0093200000000c0920000000000c',
  CO:
    'ccccccbaac999cccccba554433cccccb5222220babcca9220000a768cb920000094322ca200000932000c9000008320000c0000072000000c0000820000000c0007200000000b0072000000000a0620000000000a',
  HJ:
    'cccccba98ccccccccca4333222cbccc93222000a8acb92200000a643ca700000083220c9000000722000b2000007200000c0000052000000b0000620000000b000520000000090040000000000904000000000008',
  LJ:
    'ccccca977cc6bccccb93222222c9cba82200000967ca820000009432c9200000062200b8000000620000a0000005200000c0000042000000a0000400000000a000400000000080030000000000803000000000007',
  MP:
    'ccccb9875cb54cccba82222220b9caa72000000854ca720000007322b8200000052000a700000042000090000004200000c0000030000000900003000000009000300000000070020000000000602000000000006',
  'UTG+1':
    'ccccc9654ca43ccba972222220a7ca962000000843c9600000006222b70000000420009500000032000090000003000000c0000020000000700002000000008000200000000070020000000000502000000000004',
  UTG:
    'ccccb7543ca32ccaa952222200a7c9822000000722b8400000005222a60000000320009200000032000080000002000000b0000020000000700002000000007000200000000050020000000000402000000000004',
};

/** Every starting hand from strongest to weakest, by all-in equity. */
const STRENGTH = (
  'AA KK QQ JJ TT AKs 99 AKo AQs 88 AJs AQo ATs AJo 77 ATo A9s 66 KQs A8s A9o KJs A7s KQo ' +
  '55 KTs A8o A6s A5s KJo A7o A4s KTo 44 QJs A3s K9s A2s A6o A5o QTs A4o K8s QJo 33 K9o A3o ' +
  'JTs A2o Q9s K7s QTo K6s 22 K5s K8o J9s Q8s K4s T9s JTo K7o K3s Q9o J8s K2s Q7s K6o T8s ' +
  'Q6s 98s K5o Q5s J9o J7s Q8o K4o T7s T9o Q4s Q3s 87s 97s K3o J6s J8o K2o J5s Q2s Q7o T6s ' +
  'T8o Q6o 96s J4s 86s 98o Q5o 76s J3s J7o T5s T7o Q4o T4s J2s 95s 85s 97o 65s 75s 87o Q3o ' +
  'J6o T3s J5o Q2o T6o T2s 54s 96o 94s 64s 86o J4o 74s 84s 76o 93s J3o 53s 92s T5o J2o 65o ' +
  'T4o 63s 83s 95o 85o 43s 75o 73s 82s T3o 52s 54o T2o 62s 94o 84o 64o 72s 42s 93o 74o 32s ' +
  '53o 92o 63o 83o 43o 73o 82o 52o 62o 72o 42o 32o'
).split(' ');

const RANKS = 'AKQJT98765432';
const TOTAL_COMBOS = 1326;

function keyAt(index: number): string {
  const row = Math.floor(index / 13);
  const column = index % 13;
  if (row === column) return RANKS[row] + RANKS[row];
  return row < column ? `${RANKS[row]}${RANKS[column]}s` : `${RANKS[column]}${RANKS[row]}o`;
}

function combosOf(key: string): number {
  if (key.length === 2) return 6;
  return key[2] === 's' ? 4 : 12;
}

const jamCache = new Map<string, Set<string>>();

/** Hands worth moving all-in with when folded to, at 2-25bb. */
export function jamChart(position: string, depthBb: number): Set<string> {
  const seat = position === 'HU' ? 'SB' : JAM[position] ? position : 'MP';
  const found = DEPTHS.findIndex((depth) => depth >= depthBb);
  const level = Math.max(found < 0 ? DEPTHS.length : found + 1, seat === 'SB' ? 1 : 2);
  const id = `${seat}:${level}`;
  let set = jamCache.get(id);
  if (!set) {
    set = new Set([...JAM[seat]].flatMap((digit, i) => (parseInt(digit, 16) >= level ? [keyAt(i)] : [])));
    jamCache.set(id, set);
  }
  return set;
}

/** Share of all starting hands in a set, from 0 to 1. */
export function shareOf(set: Set<string>): number {
  let combos = 0;
  for (const key of set) combos += combosOf(key);
  return combos / TOTAL_COMBOS;
}

const topCache = new Map<number, Set<string>>();

/** The strongest `share` of all starting hands. */
export function topHands(share: number): Set<string> {
  const percent = Math.round(Math.min(1, Math.max(0, share)) * 100);
  let set = topCache.get(percent);
  if (!set) {
    set = new Set<string>();
    let combos = 0;
    for (const key of STRENGTH) {
      if (combos >= (percent / 100) * TOTAL_COMBOS) break;
      set.add(key);
      combos += combosOf(key);
    }
    topCache.set(percent, set);
  }
  return set;
}

const grown = new WeakMap<Set<string>, Map<number, Set<string>>>();

/**
 * Loosens or tightens a range to `factor` times its size. Growing keeps every hand
 * already there and adds the strongest ones missing.
 */
export function resize(range: Set<string>, factor: number): Set<string> {
  if (Math.abs(factor - 1) < 0.1) return range;
  const percent = Math.round(Math.min(1, shareOf(range) * factor) * 100);
  if (factor < 1) return topHands(percent / 100);

  let sizes = grown.get(range);
  if (!sizes) grown.set(range, (sizes = new Map()));
  let set = sizes.get(percent);
  if (!set) {
    set = new Set(range);
    let combos = shareOf(range) * TOTAL_COMBOS;
    for (const key of STRENGTH) {
      if (combos >= (percent / 100) * TOTAL_COMBOS) break;
      if (set.has(key)) continue;
      set.add(key);
      combos += combosOf(key);
    }
    sizes.set(percent, set);
  }
  return set;
}
