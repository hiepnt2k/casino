import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  NO_BETS,
  clearTable,
  coupStep,
  createBacState,
  dealCoup,
  totalBet,
  type BacBets,
  type BacSpot,
  type BacState,
} from '@/lib/baccarat/engine';
import { playFromWallet, useWalletStore } from './walletStore';

interface BaccaratStore {
  game: BacState;
  /** Chip that a tap on the table puts down. */
  chip: number;
  /** Bets on the table after each chip, so the last one can be taken back. */
  placed: BacBets[];
  chooseChip: (chip: number) => void;
  place: (spot: BacSpot) => void;
  undo: () => void;
  clear: () => void;
  deal: () => void;
  dealerMove: () => void;
  changeBet: () => void;
}

export function currentBets(placed: BacBets[]): BacBets {
  return placed.at(-1) ?? NO_BETS;
}

/** Saved after every move, so a reload picks the coup up where it was. */
export const useBaccaratStore = create<BaccaratStore>()(
  persist(
    (set) => ({
      game: createBacState(),
      chip: 25,
      placed: [],
      chooseChip: (chip) => set({ chip }),
      place: (spot) =>
        set((s) => {
          const bets = currentBets(s.placed);
          const { balance } = useWalletStore.getState();
          if (s.game.phase !== 'betting' || totalBet(bets) + s.chip > balance) return s;
          return { placed: [...s.placed, { ...bets, [spot]: bets[spot] + s.chip }] };
        }),
      undo: () => set((s) => ({ placed: s.placed.slice(0, -1) })),
      clear: () => set({ placed: [] }),
      deal: () => set((s) => ({ game: playFromWallet('baccarat', s.game, (g) => dealCoup(g, currentBets(s.placed))) })),
      dealerMove: () => set((s) => ({ game: playFromWallet('baccarat', s.game, coupStep) })),
      changeBet: () =>
        set((s) => {
          const affordable = totalBet(currentBets(s.placed)) <= useWalletStore.getState().balance;
          return { game: clearTable(s.game), placed: affordable ? s.placed : [] };
        }),
    }),
    {
      name: 'casino-baccarat',
      // Raise this when BacState changes shape: older saves are then dropped.
      version: 1,
      storage: createJSONStorage(() => window.sessionStorage),
      partialize: ({ game, chip, placed }) => ({ game, chip, placed }),
    },
  ),
);
