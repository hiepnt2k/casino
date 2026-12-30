import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { decideBotAction } from '@/lib/poker/ai';
import { applyAction, createInitialState, resumeRunout, startNewHand } from '@/lib/poker/gameEngine';
import type { ActionResult, GameState } from '@/lib/poker/types';

interface PokerStore {
  game: GameState;
  deal: () => void;
  restart: () => void;
  /** The human's move. */
  act: (action: ActionResult) => void;
  /** Plays the next bot move or runout street, unless the table has moved on from `seen`. */
  advance: (seen: GameState) => void;
}

/** Saved after every move, so a reload picks the hand up where it was. */
export const usePokerStore = create<PokerStore>()(
  persist(
    (set, get) => ({
      game: createInitialState(),
      deal: () => set({ game: startNewHand(get().game) }),
      restart: () => set({ game: createInitialState() }),
      act: (action) => set({ game: applyAction(get().game, action) }),
      advance: (seen) => {
        const { game } = get();
        if (game !== seen || game.isHandOver || game.waitingForHuman) return;
        if (game.runout) {
          set({ game: resumeRunout(game) });
          return;
        }
        const bot = game.players[game.currentPlayerIndex];
        if (!bot || bot.isHuman) return;
        set({ game: applyAction(game, decideBotAction(game, bot)) });
      },
    }),
    {
      name: 'casino-poker',
      // Raise this when GameState changes shape: older saves are then dropped.
      version: 1,
      storage: createJSONStorage(() => window.sessionStorage),
      partialize: ({ game }) => ({ game }),
    },
  ),
);
