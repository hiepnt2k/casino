'use client';

import Link from 'next/link';
import { useHydrated } from '@/hooks/useHydrated';
import { formatMoney } from '@/lib/poker/format';
import { useAccountStore } from '@/stores/accountStore';
import { useWalletStore } from '@/stores/walletStore';
import { AccountMenu } from './auth/AccountMenu';
import { PLAIN, focus } from './tableButtons';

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
          <span className="font-display text-2xl leading-none font-bold text-[#f6f1e7] max-[360px]:sr-only">Casino</span>
        </Link>

        {mine && (
          <div className="flex h-11 min-w-0 items-center rounded-full border border-[#e4c36a]/40 bg-[rgba(16,18,24,0.85)]">
            <span className="flex items-center gap-2 pr-3.5 pl-4">
              <WalletIcon />
              <span className="sr-only">Balance</span>
              <span className="text-lg leading-none font-extrabold text-[#f0d78c] tabular-nums">{formatMoney(balance)}</span>
            </span>
            {account && <AccountMenu account={account} />}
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

function WalletIcon() {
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
