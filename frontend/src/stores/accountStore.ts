import { create } from 'zustand';
import { fetchAccount, logout, type Account } from '@/lib/auth/api';

interface AccountStore {
  /** Undefined until the server has answered, null for a guest. */
  account: Account | null | undefined;
  setAccount: (account: Account | null) => void;
  load: () => Promise<void>;
  signOut: () => Promise<void>;
}

/** Who is signed in. Not saved here: the session cookie is what counts. */
export const useAccountStore = create<AccountStore>()((set) => ({
  account: undefined,
  setAccount: (account) => set({ account }),
  load: async () => {
    // The games work without an account, so a missing server only means playing as a guest.
    const account = await fetchAccount().catch(() => null);
    set({ account });
  },
  signOut: async () => {
    await logout();
    set({ account: null });
  },
}));
