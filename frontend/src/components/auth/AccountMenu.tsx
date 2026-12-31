'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useMoneyInPlay } from '@/hooks/useMoneyInPlay';
import type { Account } from '@/lib/auth/api';
import { useAccountStore } from '@/stores/accountStore';
import { showError } from '@/stores/toastStore';
import { GOLD, focus } from '../tableButtons';

const item = `flex min-h-11 w-full cursor-pointer items-center rounded-xl px-3 text-left text-sm font-bold text-[#e7dcc8] transition hover:bg-[#e4c36a]/15 hover:text-[#f0d78c] disabled:opacity-50 ${focus}`;

/** Who is signed in. Opens to the account's details and the way out. */
export function AccountMenu({ account }: { account: Account }) {
  const signOut = useAccountStore((s) => s.signOut);
  const inPlay = useMoneyInPlay();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const press = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      toggle.current?.focus();
    };
    document.addEventListener('pointerdown', press);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', press);
      document.removeEventListener('keydown', key);
    };
  }, [open]);

  const leave = async () => {
    // Tables are only kept in this tab, and cleared for the next player.
    if (inPlay && !window.confirm(`You still have money in ${inPlay.name}. Sign out and give it up?`)) return;
    setLeaving(true);
    await signOut().catch((error) => {
      showError(error);
      setLeaving(false);
    });
  };

  return (
    <div ref={root} className="relative h-full min-w-0 border-l border-[#e4c36a]/25">
      <button
        ref={toggle}
        type="button"
        aria-expanded={open}
        aria-label={`Account: ${account.username}`}
        onClick={() => setOpen(!open)}
        className={`flex h-full max-w-full cursor-pointer items-center gap-2 rounded-r-full pr-3 pl-2 text-[#e7dcc8] max-[400px]:pr-1.5 transition hover:bg-[#e4c36a]/10 ${focus}`}
      >
        <span aria-hidden className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-extrabold uppercase ${GOLD}`}>
          {account.username[0]}
        </span>
        <span className="max-w-32 truncate text-sm font-bold max-sm:hidden">{account.username}</span>
        <svg
          viewBox="0 0 12 12"
          className={`size-3 shrink-0 text-[#e4c36a] transition-transform max-[400px]:hidden ${open ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="m2.5 4.5 3.5 3.5 3.5-3.5" />
        </svg>
      </button>

      {open && (
        <div className="absolute top-full right-0 mt-2 w-60 rounded-2xl border border-[#e4c36a]/35 bg-[#12141b] p-2 shadow-[0_18px_44px_rgba(0,0,0,0.6)]">
          <div className="mb-2 border-b border-[#e4c36a]/15 px-3 pt-2 pb-3">
            <p className="truncate font-bold text-[#f6f1e7]">{account.username}</p>
            <p className="mt-0.5 truncate text-sm text-[#a89b86]">{account.email}</p>
          </div>
          <Link href="/profile" onClick={() => setOpen(false)} className={item}>
            Profile
          </Link>
          <Link href="/history" onClick={() => setOpen(false)} className={item}>
            Transactions
          </Link>
          <Link href="/stats" onClick={() => setOpen(false)} className={item}>
            Statistics
          </Link>
          <button
            type="button"
            disabled={leaving}
            onClick={leave}
            className={item}
          >
            {leaving ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      )}
    </div>
  );
}
