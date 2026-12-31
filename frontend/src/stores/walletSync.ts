import { ApiError } from '@/lib/api';
import type { Account } from '@/lib/auth/api';
import { fetchBalance, requestDaily, requestRefill, sendChange } from '@/lib/wallet/api';
import { useBaccaratStore } from './baccaratStore';
import { useBingoStore } from './bingoStore';
import { useBlackjackStore } from './blackjackStore';
import { useCrapsStore } from './crapsStore';
import { usePokerStore } from './pokerStore';
import { useRouletteStore } from './rouletteStore';
import { useSlotsStore } from './slotsStore';
import { showToast } from './toastStore';
import { cents, useWalletStore } from './walletStore';

/**
 * Keeps the wallet of a signed-in player in step with the server. Games change the local balance
 * at once; the changes follow in the background, one request at a time.
 */

const wallet = useWalletStore;

/** Requests run one after the other: an answer always covers everything sent before it. */
let lane: Promise<unknown> = Promise.resolve();

function inLane<T>(job: () => Promise<T>): Promise<T> {
  const result = lane.then(job);
  lane = result.catch(() => undefined);
  return result;
}

/** Takes over what the server says. Changes it has not heard of yet still count on top. */
function adopt(balance: number) {
  wallet.setState((s) => ({ balance: s.pending.reduce((sum, { amount }) => cents(sum + amount), balance) }));
}

async function sendAll() {
  for (;;) {
    const { owner, pending } = wallet.getState();
    const change = pending[0];
    if (owner === null || !change) return;
    try {
      const balance = await sendChange(change);
      // More may have been added at the end meanwhile.
      wallet.setState((s) => ({ pending: s.pending.slice(1) }));
      adopt(balance);
    } catch (error) {
      const refused = error instanceof ApiError && (error.status === 400 || error.status === 409);
      if (!refused) throw error;
      // The same money was already spent in another tab. The server is right.
      const balance = await fetchBalance();
      wallet.setState({ pending: [], balance });
      showToast('Your balance changed in another tab, so it was corrected here.');
    }
  }
}

/** Sends every change that is still waiting. Fails when the server cannot be reached. */
export const sendChanges = () => inLane(sendAll);

/** Also picks up what happened in other tabs and on other devices. */
export const refreshWallet = () =>
  inLane(async () => {
    await sendAll();
    if (wallet.getState().owner !== null) adopt(await fetchBalance());
  });

/** Asks the server for new money, which it only gives to an empty wallet. */
export const refillWallet = () =>
  inLane(async () => {
    await sendAll();
    if (wallet.getState().owner !== null) adopt(await requestRefill());
  });

/** Collects the daily bonus and answers with where the player stands now. */
export const collectDaily = () =>
  inLane(async () => {
    await sendAll();
    const { balance, daily } = await requestDaily();
    if (wallet.getState().owner !== null) adopt(balance);
    return daily;
  });

function reset<T>(store: { getInitialState: () => T; setState: (state: T, replace: true) => void }) {
  store.setState(store.getInitialState(), true);
}

function clearTables() {
  reset(usePokerStore);
  reset(useBlackjackStore);
  reset(useBaccaratStore);
  reset(useRouletteStore);
  reset(useCrapsStore);
  reset(useSlotsStore);
  reset(useBingoStore);
}

/** Hands the tab to an account or a guest. Tables that were played with someone else's money are cleared. */
export const openWallet = (account: Account | null) =>
  inLane(async () => {
    const owner = account?.id ?? null;
    if (owner === wallet.getState().owner) {
      await sendAll();
      if (owner !== null) adopt(await fetchBalance());
      return;
    }
    const balance = owner === null ? 0 : await fetchBalance();
    clearTables();
    wallet.setState({ owner, balance, pending: [] });
  });
