import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { CrapsBet } from '@/lib/craps/bets';
import {
  createCrapsState,
  landDice,
  putBet,
  repeatBets,
  stakeFor,
  takeBack,
  takeDownAll,
  throwDice,
  type CrapsState,
} from '@/lib/craps/engine';
import { playFromWallet } from './walletStore';

interface CrapsStore {
  game: CrapsState;
  /** Chip that a tap on the table puts down. */
  chip: number;
  /** Bets made since the last roll, so they can be taken back one by one. */
  placed: { id: CrapsBet; stake: number }[];
  chooseChip: (chip: number) => void;
  /** Bets are paid for as they are put down, since many stay on the table for several rolls. */
  place: (id: CrapsBet) => void;
  undo: () => void;
  clear: () => void;
  repeat: () => void;
  roll: () => void;
  land: () => void;
}

/** Saved after every move, so a reload throws the same dice again instead of new ones. */
export const useCrapsStore = create<CrapsStore>()(
  persist(
    (set) => ({
      game: createCrapsState(),
      chip: 25,
      placed: [],
      chooseChip: (chip) => set({ chip }),
      place: (id) =>
        set((s) => {
          const stake = stakeFor(s.game, id, s.chip);
          const game = playFromWallet('craps', s.game, (g) => putBet(g, id, stake));
          return game === s.game ? s : { game, placed: [...s.placed, { id, stake }] };
        }),
      undo: () =>
        set((s) => {
          const last = s.placed.at(-1);
          if (!last) return s;
          const game = playFromWallet('craps', s.game, (g) => takeBack(g, last.id, last.stake), true);
          return { game, placed: s.placed.slice(0, -1) };
        }),
      clear: () => set((s) => ({ game: playFromWallet('craps', s.game, takeDownAll, true), placed: [] })),
      repeat: () => set((s) => ({ game: playFromWallet('craps', s.game, repeatBets), placed: [] })),
      roll: () => set((s) => ({ game: playFromWallet('craps', s.game, throwDice), placed: [] })),
      land: () => set((s) => ({ game: playFromWallet('craps', s.game, landDice) })),
    }),
    {
      name: 'casino-craps',
      // Raise this when CrapsState changes shape: older saves are then dropped.
      version: 1,
      storage: createJSONStorage(() => window.sessionStorage),
      partialize: ({ game, chip, placed }) => ({ game, chip, placed }),
    },
  ),
);
