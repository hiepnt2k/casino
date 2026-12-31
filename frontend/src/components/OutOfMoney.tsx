'use client';

import Link from 'next/link';
import { useMoneyInPlay } from '@/hooks/useMoneyInPlay';
import { formatMoney } from '@/lib/poker/format';
import { STARTING_BALANCE, useWalletStore } from '@/stores/walletStore';

const look =
  'inline-grid min-h-12 cursor-pointer place-items-center rounded-xl bg-[linear-gradient(180deg,#f0d78c,#c9a227)] px-5 font-extrabold text-[#1a1408] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f0d78c]';

/** The way back in for an empty wallet: finish what is still in play, or start afresh. */
export function OutOfMoney() {
  const refill = useWalletStore((s) => s.refill);
  const inPlay = useMoneyInPlay();
  if (inPlay) {
    return (
      <Link href={inPlay.href} className={look}>
        Your money is in {inPlay.name}. Go there
      </Link>
    );
  }
  return (
    <button type="button" className={look} onClick={refill}>
      Start again with {formatMoney(STARTING_BALANCE)}
    </button>
  );
}
