'use client';

import { useEffect, useState } from 'react';
import { useToastStore, type Toast } from '@/stores/toastStore';
import { focus } from './tableButtons';

const SHOWN_MS = 6000;

/** Error messages at the top, below the header. In the middle, to leave the account menu free. */
export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  return (
    // Always there, because screen readers only read out what is added to a region they know.
    <div aria-live="assertive" className="pointer-events-none fixed top-[72px] right-4 left-4 z-50 grid justify-items-center gap-2">
      {toasts.map((toast) => (
        <Message key={toast.id} toast={toast} />
      ))}
    </div>
  );
}

function Message({ toast }: { toast: Toast }) {
  const dismiss = useToastStore((s) => s.dismiss);
  const [held, setHeld] = useState(false);

  // Stays as long as someone points at it.
  useEffect(() => {
    if (held) return;
    const timer = window.setTimeout(() => dismiss(toast.id), SHOWN_MS);
    return () => window.clearTimeout(timer);
  }, [held, dismiss, toast.id]);

  return (
    <div
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      className="pointer-events-auto flex w-full max-w-sm animate-status items-center gap-3 rounded-2xl border border-[#ff8f86]/50 bg-[#1b1216] py-1.5 pr-1.5 pl-4 shadow-[0_18px_44px_rgba(0,0,0,0.6)]"
    >
      <svg viewBox="0 0 20 20" className="size-5 shrink-0 text-[#ff8f86]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
        <circle cx="10" cy="10" r="8" />
        <path d="M10 6v4.5M10 13.7v.1" />
      </svg>
      <p className="m-0 min-w-0 flex-1 py-1.5 text-sm leading-snug font-semibold text-[#f6f1e7]">{toast.text}</p>
      <button
        type="button"
        aria-label="Dismiss"
        onClick={() => dismiss(toast.id)}
        className={`grid size-10 shrink-0 cursor-pointer place-items-center self-start rounded-xl text-[#a89b86] transition hover:bg-white/10 hover:text-[#f6f1e7] ${focus}`}
      >
        <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
          <path d="m2 2 8 8M10 2l-8 8" />
        </svg>
      </button>
    </div>
  );
}
