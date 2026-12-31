import type { GameState, Player, TableAction } from './types';
import { chartPosition, isBigBlind } from './position';
import { shareOf } from './pushfold';
import { openRange, pushRange } from './ranges';

/** How often something happened next to how often a solid player would have done it. */
export interface Tally {
  done: number;
  expected: number;
}

/** What the table has seen the human do since the game started. Only public actions. */
export interface Reads {
  /** Raised when folded to. */
  open: Tally;
  /** Open-shoved a stack deep enough that solid players rarely do. */
  jam: Tally;
  threeBet: Tally;
  /** Folded a blind to a single raise. */
  foldBlind: Tally;
  /** Folded to a bet after the flop. */
  foldToBet: Tally;
  /** Bet after the flop when nobody had bet yet. */
  stab: Tally;
}

const blank = (): Tally => ({ done: 0, expected: 0 });

export function emptyReads(): Reads {
  return {
    open: blank(),
    jam: blank(),
    threeBet: blank(),
    foldBlind: blank(),
    foldToBet: blank(),
    stab: blank(),
  };
}

/** Expected events to see before a read is trusted about halfway. */
const PATIENCE: Record<keyof Reads, number> = {
  open: 1.5,
  jam: 1,
  threeBet: 0.8,
  foldBlind: 3,
  foldToBet: 4,
  stab: 4,
};

/** 1 means "plays like a solid regular", 2 means "does this twice as often". */
export function tendency(state: GameState, kind: keyof Reads): number {
  const tally = state.reads?.[kind];
  if (!tally) return 1;
  return (tally.done + PATIENCE[kind]) / (tally.expected + PATIENCE[kind]);
}

/** Records one action by the human. `state` is the table just before they acted. */
export function noteAction(state: GameState, me: Player, action: TableAction): Reads {
  const notes = state.notes ?? emptyReads();
  if (!me.isHuman) return notes;
  const next = { ...notes };
  const note = (kind: keyof Reads, happened: boolean, expected: number) => {
    next[kind] = {
      done: next[kind].done + (happened ? 1 : 0),
      expected: next[kind].expected + expected,
    };
  };

  if (action.street !== 'preflop') {
    if (action.facing > 0) note('foldToBet', action.kind === 'fold', 0.45);
    else note('stab', action.kind === 'bet', 0.4);
    return next;
  }

  // The nit fee makes folding correct, so those hands say nothing about style.
  if (state.nitId === me.id && !me.enteredPot) return next;

  const position = chartPosition(state, me);
  const raises = state.history.filter((a) => a.kind === 'raise').length;
  const limped = state.history.some((a) => a.kind === 'call');
  const raised = action.kind === 'raise';
  const bb = state.bigBlind;
  const deepest = Math.max(
    0,
    ...state.players
      .filter((p) => p.id !== me.id && !p.isFolded && p.holeCards.length > 0)
      .map((p) => p.chips + p.betThisStreet),
  );
  const depth = Math.min(me.chips + me.betThisStreet, deepest) / bb;

  if (raises === 0 && !limped && !isBigBlind(position)) {
    const chart = depth <= 13 ? pushRange(position, depth) : openRange(position, 'tag');
    note('open', raised, shareOf(chart));
    if (depth > 13) note('jam', raised && action.to >= bb * Math.min(depth * 0.6, 12), 0.02);
  } else if (raises === 1) {
    note('threeBet', raised, position !== 'HUBB' ? 0.07 : depth <= 25 ? 0.2 : 0.1);
    if (position === 'SB' || isBigBlind(position)) note('foldBlind', action.kind === 'fold', 0.6);
  }
  return next;
}
