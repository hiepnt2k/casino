'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAccountStore } from '@/stores/accountStore';
import { focus } from '../tableButtons';

const pill = `grid min-h-10 cursor-pointer place-items-center rounded-full px-4 text-sm font-extrabold transition disabled:opacity-50 ${focus}`;

/** Sign in, or who is signed in and the way out. */
export function AccountMenu() {
  const { account, load, signOut } = useAccountStore();
  const [leaving, setLeaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    void load();
  }, [load]);

  if (account === undefined) return null;
  if (account === null) {
    return (
      <Link href="/login" className={`${pill} bg-[linear-gradient(180deg,#f0d78c,#c9a227)] text-[#1a1408] hover:brightness-110`}>
        Sign in
      </Link>
    );
  }

  const leave = async () => {
    setLeaving(true);
    setFailed(false);
    await signOut().catch(() => setFailed(true));
    setLeaving(false);
  };
  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="truncate text-sm font-bold text-[#e7dcc8] max-[400px]:sr-only">{account.username}</span>
      <button
        type="button"
        disabled={leaving}
        onClick={leave}
        className={`${pill} shrink-0 border border-[#e4c36a]/45 bg-[rgba(16,18,24,0.82)] text-[#e7dcc8] hover:border-[#e4c36a]`}
      >
        {failed ? 'Try again' : 'Sign out'}
      </button>
    </div>
  );
}
