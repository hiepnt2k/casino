'use client';

import { useEffect } from 'react';
import { ApiError } from '@/lib/api';
import { useAccountStore } from '@/stores/accountStore';
import { useWalletStore } from '@/stores/walletStore';
import { refreshWallet, sendChanges } from '@/stores/walletSync';

const RETRY_MS = 5000;

/** Finds out who is playing and keeps their wallet in step with the server, on every page. */
export function AccountSync() {
  useEffect(() => {
    let timer = 0;
    const later = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(load, RETRY_MS);
    };
    const load = async () => {
      if (!(await useAccountStore.getState().load())) later();
    };
    const run = (job: () => Promise<void>) =>
      job().catch((error) => {
        // Signed out elsewhere, or the session ran out: ask again who this is.
        if (error instanceof ApiError && error.status === 401) void load();
        else later();
      });
    void load();

    const unsubscribe = useWalletStore.subscribe((now, before) => {
      if (now.unsent !== 0 && now.unsent !== before.unsent) void run(sendChanges);
    });
    const back = () => {
      if (document.visibilityState === 'visible' && useAccountStore.getState().account) void run(refreshWallet);
    };
    document.addEventListener('visibilitychange', back);
    return () => {
      window.clearTimeout(timer);
      unsubscribe();
      document.removeEventListener('visibilitychange', back);
    };
  }, []);
  return null;
}
