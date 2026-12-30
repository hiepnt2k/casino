import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** What everyone walks in with. */
export const STARTING_BALANCE = 20_000;
/** Below this no slot spin is affordable, so the house offers a fresh start. */
const BROKE_BELOW = 10;

interface WalletStore {
  balance: number;
  credit: (amount: number) => void;
  /** Takes the amount if the balance covers it. */
  spend: (amount: number) => boolean;
  refill: () => void;
}

/** The one pile of money that every game is played from. */
export const useWalletStore = create<WalletStore>()(
  persist(
    (set, get) => ({
      balance: STARTING_BALANCE,
      credit: (amount) => set((s) => ({ balance: s.balance + amount })),
      spend: (amount) => {
        const { balance } = get();
        if (balance < amount) return false;
        set({ balance: balance - amount });
        return true;
      },
      refill: () => {
        if (isBroke(get().balance)) set({ balance: STARTING_BALANCE });
      },
    }),
    {
      name: 'casino-wallet',
      version: 1,
      storage: createJSONStorage(() => window.sessionStorage),
      partialize: ({ balance }) => ({ balance }),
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
  const { balance } = useWalletStore.getState();
  const before = { ...game, bankroll: balance };
  const after = step(before);
  if (after === before) return game;
  if (after.bankroll !== balance) useWalletStore.setState({ balance: after.bankroll });
  return after;
}
