import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Change } from '@/lib/wallet/api';

// The starting money comes from the server only, see WalletService.java.
// export const STARTING_BALANCE = 20_000;
/** Below this no slot spin is affordable, so the house offers a fresh start. The server uses the same number. */
const BROKE_BELOW = 10;

interface WalletStore {
  /** The account whose money this is, null for a guest, who has none. */
  owner: number | null;
  /** What the player can bet now, including changes the server has not confirmed yet. */
  balance: number;
  /** Change on its way to the server. Kept until it is confirmed, so it can be sent again after a reload. */
  sending: Change | null;
  /** Sum of the changes made since then. */
  unsent: number;
  credit: (amount: number) => void;
  /** Takes the amount if the balance covers it. */
  spend: (amount: number) => boolean;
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
      sending: null,
      unsent: 0,
      credit: (amount) =>
        set((s) => ({
          balance: cents(s.balance + amount),
          unsent: s.owner === null ? 0 : cents(s.unsent + amount),
        })),
      spend: (amount) => {
        if (get().balance < amount) return false;
        get().credit(-amount);
        return true;
      },
    }),
    {
      name: 'casino-wallet',
      version: 2,
      // Guests used to get money from here. Only what belongs to an account is kept.
      migrate: (saved) => ((saved as Partial<WalletStore>).owner ? (saved as WalletStore) : {}),
      storage: createJSONStorage(() => window.sessionStorage),
      partialize: ({ owner, balance, sending, unsent }) => ({ owner, balance, sending, unsent }),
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
export function playFromWallet<T extends { bankroll: number }>(game: T, step: (game: T) => T): T {
  const { balance, credit } = useWalletStore.getState();
  const before = { ...game, bankroll: balance };
  const after = step(before);
  if (after === before) return game;
  if (after.bankroll !== balance) credit(after.bankroll - balance);
  return after;
}
