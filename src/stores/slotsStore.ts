import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { createSlotsState, finishSpin, setBet, startSpin, type SlotsState } from '@/lib/slots/engine';

interface SlotsStore {
  game: SlotsState;
  chooseBet: (bet: number) => void;
  spin: () => void;
  stop: () => void;
  rebuy: () => void;
}

/** Saved after every move, so a reload finishes the spin that was already paid for. */
export const useSlotsStore = create<SlotsStore>()(
  persist(
    (set) => ({
      game: createSlotsState(),
      chooseBet: (bet) => set((s) => ({ game: setBet(s.game, bet) })),
      spin: () => set((s) => ({ game: startSpin(s.game) })),
      stop: () => set((s) => ({ game: finishSpin(s.game) })),
      rebuy: () => set({ game: createSlotsState() }),
    }),
    {
      name: 'casino-slots',
      // Raise this when SlotsState or the reel strips change: older saves are then dropped.
      version: 1,
      storage: createJSONStorage(() => window.sessionStorage),
      partialize: ({ game }) => ({ game }),
    },
  ),
);
