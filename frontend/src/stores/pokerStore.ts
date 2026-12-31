import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { decideBotAction } from '@/lib/poker/ai';
import { BUY_IN, applyAction, createInitialState, resumeRunout, startNewHand } from '@/lib/poker/gameEngine';
import type { ActionResult, Finish, GameState } from '@/lib/poker/types';
import { useWalletStore } from './walletStore';

interface PokerStore {
  game: GameState;
  /** Deals the next hand. The first one costs the buy-in, and waits if the wallet is short. */
  deal: () => void;
  /** Clears the table for a new tournament. Leaving while still in gives up the buy-in. */
  restart: () => void;
  /** The human's move. */
  act: (action: ActionResult) => void;
  /** Plays the next bot move or runout street, unless the table has moved on from `seen`. */
  advance: (seen: GameState) => void;
}

function humanFinish(game: GameState): Finish | undefined {
  const human = game.players.find((p) => p.isHuman);
  return game.finishes.find((f) => f.playerId === human?.id);
}

/** Bought in and not out yet. */
export function isSeated(game: GameState): boolean {
  return game.handNumber > 0 && !humanFinish(game);
}

/** Saved after every move, so a reload picks the hand up where it was. */
export const usePokerStore = create<PokerStore>()(
  persist(
    (set, get) => {
      /** Moves the table on, and pays the human's prize the moment their place is settled. */
      const moveTo = (next: GameState) => {
        const finish = humanFinish(next);
        if (finish && !humanFinish(get().game)) useWalletStore.getState().credit(finish.prize, 'poker');
        set({ game: next });
      };
      return {
        game: createInitialState(),
        deal: () => {
          const { game } = get();
          if (game.handNumber === 0 && !useWalletStore.getState().spend(BUY_IN, 'poker')) return;
          moveTo(startNewHand(game));
        },
        restart: () => set({ game: createInitialState() }),
        act: (action) => moveTo(applyAction(get().game, action)),
        advance: (seen) => {
          const { game } = get();
          if (game !== seen || game.isHandOver || game.waitingForHuman) return;
          if (game.runout) {
            moveTo(resumeRunout(game));
            return;
          }
          const bot = game.players[game.currentPlayerIndex];
          if (!bot || bot.isHuman) return;
          moveTo(applyAction(game, decideBotAction(game, bot)));
        },
      };
    },
    {
      name: 'casino-poker',
      // Raise this when GameState changes shape: older saves are then dropped.
      version: 2,
      storage: createJSONStorage(() => window.sessionStorage),
      partialize: ({ game }) => ({ game }),
    },
  ),
);
