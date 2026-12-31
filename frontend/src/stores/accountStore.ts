import { create } from 'zustand';
import { fetchAccount, logout, type Account } from '@/lib/auth/api';
import { openWallet, sendChanges } from './walletSync';
import { useWalletStore } from './walletStore';

interface AccountStore {
  /** Undefined until the server has answered, null for a guest. */
  account: Account | null | undefined;
  /** Seats an account at the tables, with its own wallet. */
  enter: (account: Account | null) => Promise<void>;
  /** Asks the server who is signed in. False when it does not answer. */
  load: () => Promise<boolean>;
  signOut: () => Promise<void>;
}

/** Who is signed in. Not saved here: the session cookie is what counts. */
export const useAccountStore = create<AccountStore>()((set, get) => ({
  account: undefined,
  enter: async (account) => {
    await openWallet(account);
    set({ account });
  },
  load: async () => {
    try {
      await get().enter(await fetchAccount());
      return true;
    } catch {
      // A player keeps playing with the balance known here until the server is back.
      // Anyone else gets the pages as a guest until then.
      if (useWalletStore.getState().owner === null) set({ account: null });
      return false;
    }
  },
  signOut: async () => {
    await sendChanges();
    await logout();
    await get().enter(null);
  },
}));
