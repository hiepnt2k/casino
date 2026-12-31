import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  clearTable,
  createRouletteState,
  finishSpin,
  startSpin,
  totalBet,
  type RouletteBets,
  type RouletteState,
} from '@/lib/roulette/engine';
import { playFromWallet, useWalletStore } from './walletStore';

interface PlacedChip {
  spot: string;
  amount: number;
}

interface RouletteStore {
  game: RouletteState;
  /** Chip that a tap on the table puts down. */
  chip: number;
  /** Chips in the order they were put down, so the last one can be taken back. */
  placed: PlacedChip[];
  chooseChip: (chip: number) => void;
  place: (spot: string) => void;
  undo: () => void;
  clear: () => void;
  spin: () => void;
  stop: () => void;
  changeBet: () => void;
}

export function betsOf(placed: PlacedChip[]): RouletteBets {
  const bets: RouletteBets = {};
  for (const { spot, amount } of placed) bets[spot] = (bets[spot] ?? 0) + amount;
  return bets;
}

/** Saved after every move, so a reload spins the same number again instead of a new one. */
export const useRouletteStore = create<RouletteStore>()(
  persist(
    (set) => ({
      game: createRouletteState(),
      chip: 25,
      placed: [],
      chooseChip: (chip) => set({ chip }),
      place: (spot) =>
        set((s) => {
          const { balance } = useWalletStore.getState();
          if (s.game.phase !== 'betting' || totalBet(betsOf(s.placed)) + s.chip > balance) return s;
          return { placed: [...s.placed, { spot, amount: s.chip }] };
        }),
      undo: () => set((s) => ({ placed: s.placed.slice(0, -1) })),
      clear: () => set({ placed: [] }),
      spin: () => set((s) => ({ game: playFromWallet('roulette', s.game, (g) => startSpin(g, betsOf(s.placed))) })),
      stop: () => set((s) => ({ game: playFromWallet('roulette', s.game, finishSpin) })),
      changeBet: () =>
        set((s) => {
          const affordable = totalBet(betsOf(s.placed)) <= useWalletStore.getState().balance;
          return { game: clearTable(s.game), placed: affordable ? s.placed : [] };
        }),
    }),
    {
      name: 'casino-roulette',
      // Raise this when RouletteState changes shape: older saves are then dropped.
      version: 1,
      storage: createJSONStorage(() => window.sessionStorage),
      partialize: ({ game, chip, placed }) => ({ game, chip, placed }),
    },
  ),
);
