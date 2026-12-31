'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMoneyInPlay } from '@/hooks/useMoneyInPlay';
import { useAccountStore } from '@/stores/accountStore';
import { useWalletStore } from '@/stores/walletStore';
import { refillWallet } from '@/stores/walletSync';

const look =
  'inline-grid min-h-12 cursor-pointer place-items-center rounded-xl bg-[linear-gradient(180deg,#f0d78c,#c9a227)] px-5 font-extrabold text-[#1a1408] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f0d78c]';

/** The way back in for an empty wallet: finish what is still in play, sign in, or start afresh. */
export function OutOfMoney() {
  const [failed, setFailed] = useState(false);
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
  if (!mine) {
    // Until the server has answered, this may still be someone with money.
    if (account === undefined) return null;
    return (
      <Link href="/login" className={look}>
        Sign in to play
      </Link>
    );
  }
  const refill = () => {
    setFailed(false);
    refillWallet().catch(() => setFailed(true));
  };
  return (
    <button type="button" className={look} onClick={refill}>
      {failed ? 'The server is not answering. Try again' : 'Start again'}
    </button>
  );
}
