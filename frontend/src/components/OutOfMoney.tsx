'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useMoneyInPlay } from '@/hooks/useMoneyInPlay';
import { useAccountStore } from '@/stores/accountStore';
import { useWalletStore } from '@/stores/walletStore';

const look =
  'inline-grid min-h-12 cursor-pointer place-items-center rounded-xl bg-[linear-gradient(180deg,#f0d78c,#c9a227)] px-5 font-extrabold text-[#1a1408] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f0d78c]';

/** Where to go with an empty wallet: to what is still in play, to the sign-in page, or to the + in the header. */
export function OutOfMoney() {
  const home = usePathname() === '/';
  const inPlay = useMoneyInPlay();
  const account = useAccountStore((s) => s.account);
  const mine = useWalletStore((s) => s.owner !== null);
  if (inPlay) {
    return (
      <Link href={inPlay.href} className={look}>
        Your money is in {inPlay.name}. Go there
      </Link>
    );
  }
  // Until the server has answered, this may still be someone with money.
  if (!mine && account === undefined) return null;
  if (mine) {
    // The header with the + is already there.
    if (home) return null;
    return (
      <Link href="/" className={look}>
        Top up on the home page
      </Link>
    );
  }
  return (
    <Link href="/login" className={look}>
      Sign in to play
    </Link>
  );
}
