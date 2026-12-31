'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { formatMoney } from '@/lib/poker/format';
import { playSound } from '@/lib/sound';
import { fetchDaily, type Daily } from '@/lib/wallet/api';
import { useSoundStore } from '@/stores/soundStore';
import { showError } from '@/stores/toastStore';
import { collectDaily, refreshWallet } from '@/stores/walletSync';
import { GOLD, PLAIN, button, focus } from './tableButtons';

/** The gift in the header: money for coming back, more for each day in a row. */
export function DailyBonus() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [daily, setDaily] = useState<Daily | null>(null);
  const [busy, setBusy] = useState(false);

  // Nobody asked for this, so nobody has to hear when it fails. The gift just stays away.
  const load = useCallback(() => fetchDaily().then(setDaily, () => undefined), []);

  useEffect(() => {
    void load();
  }, [load]);

  // The next one is there at midnight, also for a page that stays open.
  const nextAt = daily?.nextAt;
  useEffect(() => {
    if (!nextAt) return;
    const timer = window.setTimeout(load, Math.max(0, Date.parse(nextAt) - Date.now()) + 2000);
    return () => window.clearTimeout(timer);
  }, [nextAt, load]);

  if (!daily) return null;
  const { day, ready, rewards } = daily;
  const reward = rewards[day - 1];
  const tomorrow = rewards[day % rewards.length];

  const collect = async () => {
    setBusy(true);
    try {
      setDaily(await collectDaily());
      if (useSoundStore.getState().on) playSound('coins');
    } catch (error) {
      // An open dialog would cover the message.
      dialog.current?.close();
      showError(error);
      // It may have been collected in another tab, and paid there.
      void load();
      void refreshWallet().catch(() => undefined);
    }
    setBusy(false);
  };

  return (
    <>
      <button
        type="button"
        aria-label={ready ? 'Daily bonus, ready to collect' : 'Daily bonus'}
        title="Daily bonus"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
        className={`relative grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border transition hover:border-[#e4c36a] max-[400px]:size-9 ${focus} ${
          ready ? 'border-[#e4c36a] bg-[#e4c36a]/20 text-[#f0d78c]' : 'border-[#e4c36a]/40 bg-[rgba(16,18,24,0.85)] text-[#e4c36a]'
        }`}
      >
        <GiftIcon className="size-5" />
        {ready && <span aria-hidden className="absolute top-0 right-0 size-3 rounded-full border-2 border-[#12141b] bg-[#ff6b5e]" />}
      </button>

      <dialog
        ref={dialog}
        aria-labelledby="daily-title"
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current.close();
        }}
        className="m-auto max-h-[calc(100dvh-24px)] w-[min(520px,calc(100vw-24px))] overflow-y-auto rounded-2xl border border-[#e4c36a]/45 bg-[#12151b] p-0 text-[#f6f1e7] [scrollbar-width:none] backdrop:bg-black/70 [&::-webkit-scrollbar]:hidden"
      >
        <div className="p-5 sm:p-7">
          <h2 id="daily-title" className="m-0 font-display text-4xl leading-none font-bold text-[#f0d78c]">
            Daily bonus
          </h2>
          <p className="mt-2 mb-0 text-[#c9bda6]">Come back every day and the bonus grows. Miss a day and it starts over.</p>

          <ol className="mt-5 mb-0 grid list-none grid-cols-4 gap-2 p-0">
            {rewards.map((amount, i) => {
              const collected = i + 1 < day || (i + 1 === day && !ready);
              const today = i + 1 === day && ready;
              return (
                <li
                  key={i}
                  aria-current={i + 1 === day ? 'date' : undefined}
                  className={`grid justify-items-center gap-1.5 rounded-xl border px-1 py-3 last:col-span-2 ${
                    today
                      ? `border-transparent ${GOLD}`
                      : collected
                        ? 'border-[#e4c36a]/45 bg-[#e4c36a]/10 text-[#e4c36a]'
                        : 'border-white/10 bg-white/[0.03] text-[#a89b86]'
                  }`}
                >
                  <span className="text-sm leading-none font-semibold">Day {i + 1}</span>
                  {collected ? <CheckIcon /> : <GiftIcon className="size-6" />}
                  <span className="leading-none font-extrabold tabular-nums max-[400px]:text-sm">{formatMoney(amount)}</span>
                  {collected && <span className="sr-only">collected</span>}
                </li>
              );
            })}
          </ol>

          <p aria-live="polite" className="mt-5 mb-0 min-h-6 text-center font-semibold">
            {!ready && (
              <>
                {formatMoney(reward)} collected. Come back after{' '}
                {new Date(daily.nextAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} for {formatMoney(tomorrow)}.
              </>
            )}
          </p>
          <div className="mt-3 flex gap-3">
            <button type="button" onClick={() => dialog.current?.close()} className={`${button} ${PLAIN} flex-1`}>
              Close
            </button>
            {ready && (
              <button type="button" disabled={busy} onClick={collect} className={`${button} ${GOLD} flex-[2]`}>
                {busy ? 'One moment…' : `Collect ${formatMoney(reward)}`}
              </button>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}

export function GiftIcon({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3.5 8h17v4h-17zM5 12v8.5h14V12M12 8v12.5" />
      <path d="M12 8C9 8 7 7 7 5.2 7 4 7.9 3.3 9 3.3c1.8 0 3 2 3 4.7 0-2.7 1.2-4.7 3-4.7 1.1 0 2 .7 2 1.9C17 7 15 8 12 8" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}
