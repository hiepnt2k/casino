'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useHydrated } from '@/hooks/useHydrated';
import { useMoneyInPlay } from '@/hooks/useMoneyInPlay';
import { formatMoney } from '@/lib/poker/format';
import { useAccountStore } from '@/stores/accountStore';
import { showError, showToast } from '@/stores/toastStore';
import { useWalletStore } from '@/stores/walletStore';
import { refillWallet } from '@/stores/walletSync';
import { AccountMenu } from './auth/AccountMenu';
import { DailyBonus } from './DailyBonus';
import { GOLD, PLAIN, focus } from './tableButtons';

/** The bar over the pages outside the games: the house on the left, the player and their money on the right. */
export function HomeHeader() {
  const hydrated = useHydrated();
  const account = useAccountStore((s) => s.account);
  const balance = useWalletStore((s) => s.balance);
  // The saved wallet is only known in the browser. It is there before the server has said who this is.
  const mine = useWalletStore((s) => s.owner !== null) && hydrated;

  return (
    <header className="sticky top-0 z-20 shrink-0 border-b border-[#e4c36a]/20 bg-[rgba(9,11,16,0.72)] px-4 backdrop-blur-md sm:px-6">
      <div className="flex h-16 items-center justify-between gap-3 [@media(max-height:600px)]:h-13">
        <Link href="/" aria-label="Casino, all games" className={`flex items-center gap-2.5 rounded-lg ${focus}`}>
          <img src="/icon.svg" alt="" className="size-9 [@media(max-height:600px)]:size-8" />
          <span className="font-display text-2xl leading-none font-bold text-[#f6f1e7] max-[440px]:sr-only">Casino</span>
        </Link>

        {mine && (
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            {account && <DailyBonus key={account.id} />}
            <div className="flex h-11 min-w-0 items-center rounded-full border border-[#e4c36a]/40 bg-[rgba(16,18,24,0.85)]">
              <span className="flex items-center gap-2 pl-4 max-[400px]:pl-3">
                {/* Millions need its place on a small phone. */}
                <span className={balance >= 1_000_000 ? 'max-[400px]:hidden' : ''}>
                  <WalletIcon />
                </span>
                <span className="sr-only">Balance</span>
                <span className="text-lg leading-none font-extrabold text-[#f0d78c] tabular-nums max-[400px]:text-base">{formatMoney(balance)}</span>
              </span>
              <TopUp />
              {account && <AccountMenu account={account} />}
            </div>
          </div>
        )}
        {!mine && account === null && (
          <Link href="/login" className={`grid h-10 place-items-center rounded-full px-5 text-sm font-extrabold transition hover:border-[#e4c36a] ${PLAIN} ${focus}`}>
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
}

/** Asks for new money. The server decides, and says why if there is none. */
function TopUp() {
  const inPlay = useMoneyInPlay();
  const [busy, setBusy] = useState(false);

  const refill = async () => {
    if (inPlay) {
      showToast(`You still have money in ${inPlay.name}. Finish there first.`);
      return;
    }
    setBusy(true);
    await refillWallet().catch(showError);
    setBusy(false);
  };

  return (
    <button
      type="button"
      aria-label="Top up"
      title="Top up"
      disabled={busy}
      onClick={refill}
      className={`mr-2 ml-2.5 grid size-7 shrink-0 cursor-pointer place-items-center rounded-full transition hover:brightness-110 active:translate-y-px disabled:opacity-50 ${GOLD} ${focus}`}
    >
      <svg viewBox="0 0 12 12" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
        <path d="M6 1.5v9M1.5 6h9" />
      </svg>
    </button>
  );
}

export function WalletIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-5 shrink-0 text-[#e4c36a]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M18 7V5a1.5 1.5 0 0 0-1.5-1.5H5.5a2.5 2.5 0 0 0 0 5H19a2 2 0 0 1 2 2V18a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18V6" />
      <path d="M21 12h-4.5a2.25 2.25 0 0 0 0 4.5H21" />
    </svg>
  );
}
