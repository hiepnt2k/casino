import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { createSlotsState, finishSpin, setBet, startSpin, type SlotsState } from '@/lib/slots/engine';
import { playFromWallet } from './walletStore';

interface SlotsStore {
  game: SlotsState;
  chooseBet: (bet: number) => void;
  spin: () => void;
  stop: () => void;
}

/** Saved after every move, so a reload finishes the spin that was already paid for. */
export const useSlotsStore = create<SlotsStore>()(
  persist(
    (set) => ({
      game: createSlotsState(),
      chooseBet: (bet) => set((s) => ({ game: playFromWallet('slots', s.game, (g) => setBet(g, bet)) })),
      spin: () => set((s) => ({ game: playFromWallet('slots', s.game, startSpin) })),
      stop: () => set((s) => ({ game: playFromWallet('slots', s.game, finishSpin) })),
    }),
    {
      name: 'casino-slots',
      // Raise this when SlotsState or the reel strips change: older saves are then dropped.
      version: 2,
      storage: createJSONStorage(() => window.sessionStorage),
      partialize: ({ game }) => ({ game }),
    },
  ),
);
