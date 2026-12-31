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
import { playFromWallet } from './walletStore';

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
}

/** Saved after every move, so a reload picks the hand up where it was. */
export const useBlackjackStore = create<BlackjackStore>()(
  persist(
    (set) => ({
      game: createBjState(),
      wager: FIRST_WAGER,
      setWager: (wager) => set({ wager }),
      deal: (bet) => set((s) => ({ game: playFromWallet('blackjack', s.game, (g) => dealHand(nextBet(g), bet)) })),
      play: (action) => set((s) => ({ game: playFromWallet('blackjack', s.game, (g) => act(g, action)) })),
      insure: (take) => set((s) => ({ game: playFromWallet('blackjack', s.game, (g) => decideInsurance(g, take)) })),
      dealerMove: () => set((s) => ({ game: playFromWallet('blackjack', s.game, dealerStep) })),
      changeBet: () => set((s) => ({ game: nextBet(s.game) })),
    }),
    {
      name: 'casino-blackjack',
      // Raise this when BjState changes shape: older saves are then dropped.
      version: 2,
      storage: createJSONStorage(() => window.sessionStorage),
      partialize: ({ game, wager }) => ({ game, wager }),
    },
  ),
);
