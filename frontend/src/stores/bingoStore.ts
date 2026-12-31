import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { MAX_CARDS, clearDraw, createBingoState, finishDraw, newCards, nextBall, startDraw, type BingoState } from '@/lib/bingo/engine';
import { playFromWallet } from './walletStore';

interface BingoStore {
  game: BingoState;
  /** Cards in play. Cannot change during a draw. */
  count: number;
  /** Price of one card. */
  chip: number;
  chooseChip: (chip: number) => void;
  chooseCount: (count: number) => void;
  swapCards: () => void;
  play: () => void;
  next: () => void;
  skip: () => void;
}

/** Saved after every ball, so a reload carries on with the same draw. */
export const useBingoStore = create<BingoStore>()(
  persist(
    (set) => ({
      game: createBingoState(),
      count: 2,
      chip: 25,
      chooseChip: (chip) => set((s) => (s.game.phase === 'drawing' ? s : { chip, game: clearDraw(s.game) })),
      chooseCount: (count) =>
        set((s) => (s.game.phase === 'drawing' || count < 1 || count > MAX_CARDS ? s : { count, game: clearDraw(s.game) })),
      swapCards: () => set((s) => ({ game: newCards(s.game, s.count) })),
      play: () => set((s) => ({ game: playFromWallet('bingo', s.game, (g) => startDraw(g, s.count, s.chip)) })),
      next: () => set((s) => ({ game: playFromWallet('bingo', s.game, (g) => nextBall(g, s.count)) })),
      skip: () => set((s) => ({ game: playFromWallet('bingo', s.game, (g) => finishDraw(g, s.count)) })),
    }),
    {
      name: 'casino-bingo',
      // Raise this when BingoState changes shape: older saves are then dropped.
      version: 1,
      storage: createJSONStorage(() => window.sessionStorage),
      partialize: ({ game, count, chip }) => ({ game, count, chip }),
    },
  ),
);
