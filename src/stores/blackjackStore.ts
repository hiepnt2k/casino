import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  act,
  createBjState,
  dealHand,
  dealerStep,
  decideInsurance,
  nextBet,
  type BjAction,
  type BjState,
} from '@/lib/blackjack/engine';

const FIRST_WAGER = 50;

interface BlackjackStore {
  game: BjState;
  wager: number;
  setWager: (wager: number) => void;
  deal: (bet: number) => void;
  play: (action: BjAction) => void;
  insure: (take: boolean) => void;
  dealerMove: () => void;
  changeBet: () => void;
  rebuy: () => void;
}

/** Saved after every move, so a reload picks the hand up where it was. */
export const useBlackjackStore = create<BlackjackStore>()(
  persist(
    (set) => ({
      game: createBjState(),
      wager: FIRST_WAGER,
      setWager: (wager) => set({ wager }),
      deal: (bet) => set((s) => ({ game: dealHand(nextBet(s.game), bet) })),
      play: (action) => set((s) => ({ game: act(s.game, action) })),
      insure: (take) => set((s) => ({ game: decideInsurance(s.game, take) })),
      dealerMove: () => set((s) => ({ game: dealerStep(s.game) })),
      changeBet: () => set((s) => ({ game: nextBet(s.game) })),
      rebuy: () => set({ game: createBjState(), wager: FIRST_WAGER }),
    }),
    {
      name: 'casino-blackjack',
      // Raise this when BjState changes shape: older saves are then dropped.
      version: 1,
      storage: createJSONStorage(() => window.sessionStorage),
      partialize: ({ game, wager }) => ({ game, wager }),
    },
  ),
);
