import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { createId, type Change, type Game } from '@/lib/wallet/api';

// The starting money comes from the server only, see WalletService.java.
// export const STARTING_BALANCE = 20_000;
/** Below this no slot spin is affordable. */
const BROKE_BELOW = 10;

interface WalletStore {
  /** The account whose money this is, null for a guest, who has none. */
  owner: number | null;
  /** What the player can bet now, including changes the server has not confirmed yet. */
  balance: number;
  /** Changes the server has not confirmed yet, oldest first. Kept so they can be sent again after a reload. */
  pending: Change[];
  /** Returned: a bet taken back before it was played, not a win. */
  credit: (amount: number, game: Game, returned?: boolean) => void;
  /** Takes the amount if the balance covers it. */
  spend: (amount: number, game: Game) => boolean;
}

/** What was saved before version 3: a change on its way, and the sum of those after it. */
interface Before3 {
  owner: number | null;
  balance: number;
  sending: Change | null;
  unsent: number;
}

/** Whole cents, so that sums of halves and tenths stay exact. */
export const cents = (amount: number) => Math.round(amount * 100) / 100;

/** The one pile of money that every game is played from. walletSync.ts keeps it in step with the server. */
export const useWalletStore = create<WalletStore>()(
  persist(
    (set, get) => ({
      owner: null,
      // balance: STARTING_BALANCE,
      balance: 0,
      pending: [],
      credit: (amount, game, returned) => {
        const change = { id: createId(), game, amount: cents(amount), returned };
        if (change.amount === 0) return;
        set((s) => ({
          balance: cents(s.balance + change.amount),
          pending: s.owner === null ? [] : [...s.pending, change],
        }));
      },
      spend: (amount, game) => {
        if (get().balance < amount) return false;
        get().credit(-amount, game);
        return true;
      },
    }),
    {
      name: 'casino-wallet',
      version: 3,
      migrate: (saved) => {
        const { owner, balance, sending, unsent } = saved as Partial<Before3>;
        // Guests used to get money from here. Only what belongs to an account is kept.
        if (!owner) return {};
        return { owner, balance, pending: [...(sending ? [sending] : []), ...(unsent ? [{ id: createId(), amount: unsent }] : [])] };
      },
      storage: createJSONStorage(() => window.sessionStorage),
      partialize: ({ owner, balance, pending }) => ({ owner, balance, pending }),
    },
  ),
);

export function isBroke(balance: number): boolean {
  return balance < BROKE_BELOW;
}

/**
 * Runs one step of a game whose rules read and change `bankroll`, with the wallet as
 * that bankroll. The copy left in the game is only a leftover: always read the wallet.
 */
export function playFromWallet<T extends { bankroll: number }>(name: Game, game: T, step: (game: T) => T, returned?: boolean): T {
  const { balance, credit } = useWalletStore.getState();
  const before = { ...game, bankroll: balance };
  const after = step(before);
  if (after === before) return game;
  if (after.bankroll !== balance) credit(after.bankroll - balance, name, returned);
  return after;
}
