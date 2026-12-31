'use client';

import { useRef, useState } from 'react';
import { formatMoney } from '@/lib/poker/format';
import type { Balances } from '@/lib/wallet/api';
import { focus } from '../tableButtons';

/** Round numbers around the data, about four steps apart. */
function ticksFor(least: number, most: number): number[] {
  // A balance that hardly moves runs through the middle, instead of looking like a wild ride.
  const room = Math.max(0, Math.max(most * 0.02, 10) - (most - least)) / 2;
  const low = Math.max(0, least - room);
  const high = most + room;
  const rough = (high - low) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 2.5, 5, 10].find((n) => n * power >= rough) ?? 10) * power;
  const ticks: number[] = [];
  for (let value = Math.floor(low / step) * step; ; value += step) {
    ticks.push(value);
    if (value >= high) return ticks;
  }
}

const short = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 });

/** The balance as a stepped line: it stays the same until something happens. */
export function BalanceChart({ balances }: { balances: Balances }) {
  const from = Date.parse(balances.from);
  const to = Date.parse(balances.to);
  const points = balances.points.map(({ at, balance }) => ({ at: Math.max(from, Date.parse(at)), balance }));
  const plot = useRef<HTMLDivElement>(null);
  /** Where the reader is pointing, from 0 on the left to 1 on the right. */
  const [spot, setSpot] = useState<number | null>(null);

  const values = points.map((p) => p.balance);
  const ticks = ticksFor(Math.min(...values), Math.max(...values));
  const low = ticks[0];
  const high = ticks[ticks.length - 1];
  const x = (at: number) => ((at - from) / (to - from)) * 100;
  const y = (balance: number) => 100 - ((balance - low) / (high - low)) * 100;

  let line = `M${x(points[0].at)} ${y(points[0].balance)}`;
  for (const p of points.slice(1)) line += `H${x(p.at)}V${y(p.balance)}`;
  line += 'H100';

  const days = (to - from) / 86_400_000;
  const label = (at: number) => {
    const date = new Date(at);
    if (days <= 2) return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: days > 300 ? '2-digit' : undefined });
  };

  const at = spot === null ? to : from + spot * (to - from);
  const now = points.findLast((p) => p.at <= at) ?? points[0];
  // There is nothing to read before the account was there.
  const point = (part: number) => setSpot(Math.min(1, Math.max(x(points[0].at) / 100, part)));
  const move = (clientX: number) => {
    const box = plot.current?.getBoundingClientRect();
    if (box) point((clientX - box.left) / box.width);
  };

  return (
    <div className="grid grid-cols-[auto_1fr] gap-x-3 text-sm text-[#a89b86] tabular-nums">
      <div aria-hidden className="relative h-56 sm:h-72">
        {/* Holds the column open for the widest label. */}
        <span className="invisible">{ticks.map((t) => `$${short.format(t)}`).reduce((a, b) => (b.length > a.length ? b : a))}</span>
        {ticks.map((tick) => (
          <span key={tick} className="absolute right-0 -translate-y-1/2" style={{ top: `${y(tick)}%` }}>
            ${short.format(tick)}
          </span>
        ))}
      </div>

      <div
        ref={plot}
        tabIndex={0}
        role="group"
        aria-label="Balance over time. Use the left and right arrow keys to read it."
        onPointerMove={(event) => move(event.clientX)}
        onPointerDown={(event) => move(event.clientX)}
        onPointerLeave={() => setSpot(null)}
        onBlur={() => setSpot(null)}
        onKeyDown={(event) => {
          const step = event.key === 'ArrowLeft' ? -0.02 : event.key === 'ArrowRight' ? 0.02 : 0;
          if (step === 0) return;
          event.preventDefault();
          point((spot ?? 1) + step);
        }}
        className={`relative h-56 cursor-crosshair touch-pan-y sm:h-72 ${focus}`}
      >
        {ticks.map((tick) => (
          <span key={tick} aria-hidden className="absolute inset-x-0 border-t border-white/[0.08]" style={{ top: `${y(tick)}%` }} />
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden>
          <path d={line} fill="none" stroke="#c9a227" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {spot !== null && (
          <>
            <span aria-hidden className="absolute inset-y-0 w-px bg-[#e7dcc8]/50" style={{ left: `${spot * 100}%` }} />
            <span
              aria-hidden
              className="absolute size-2.5 -translate-1/2 rounded-full bg-[#e4c36a] ring-2 ring-[#12141b]"
              style={{ left: `${spot * 100}%`, top: `${y(now.balance)}%` }}
            />
            <p
              role="status"
              className="pointer-events-none absolute top-0 z-10 m-0 rounded-xl border border-[#e4c36a]/40 bg-[#12141b] px-3 py-2 whitespace-nowrap shadow-[0_12px_30px_rgba(0,0,0,0.6)]"
              style={spot > 0.5 ? { right: `calc(${(1 - spot) * 100}% + 12px)` } : { left: `calc(${spot * 100}% + 12px)` }}
            >
              <strong className="block text-base text-[#f6f1e7]">{formatMoney(now.balance)}</strong>
              {new Date(at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
            </p>
          </>
        )}
      </div>

      <div aria-hidden className="col-start-2 mt-2 flex justify-between">
        {[0, 1 / 3, 2 / 3, 1].map((part) => (
          <span key={part}>{label(from + part * (to - from))}</span>
        ))}
      </div>
    </div>
  );
}
