'use client';

import { useRef } from 'react';
import { formatChips } from '@/lib/poker/format';
import {
  BONUS_PAYS,
  FREE_SPINS,
  LINES,
  LINE_PAYS,
  REELS,
  ROWS,
  type LineSymbol,
} from '@/lib/slots/engine';
import { LINE_COLORS } from './Reels';
import { SYMBOL_NAMES, SymbolIcon } from './SymbolIcon';

const SYMBOLS: LineSymbol[] = ['7', 'K', 'B', 'C', 'S', 'H'];

/** What every combination pays at the current bet. */
export function PayTable({ bet }: { bet: number }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const lineBet = bet / LINES.length;

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className="cursor-pointer rounded-full border border-[#e4c36a]/45 px-3 py-0.5 text-sm font-bold text-[#f0d78c] hover:border-[#e4c36a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f0d78c]"
      >
        Pays
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="slots-pays"
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current.close();
        }}
        className="m-auto max-h-[calc(100dvh-24px)] w-[min(560px,calc(100vw-24px))] overflow-y-auto rounded-2xl border border-[#e4c36a]/45 bg-[#12151b] p-0 text-[#f6f1e7] backdrop:bg-black/70"
      >
        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 id="slots-pays" className="m-0 font-display text-3xl leading-none font-bold text-[#f0d78c]">
              Pays at bet {formatChips(bet)}
            </h2>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="min-h-10 cursor-pointer rounded-xl border border-[#e4c36a]/35 px-4 font-bold text-[#e7dcc8] hover:border-[#e4c36a] focus-visible:outline-2 focus-visible:outline-[#f0d78c]"
            >
              Close
            </button>
          </div>

          <table className="mt-3 w-full border-collapse text-right tabular-nums">
            <thead className="text-sm text-[#a89b86]">
              <tr>
                <th className="text-left font-semibold">In a row from the left</th>
                <th className="font-semibold">3</th>
                <th className="font-semibold">4</th>
                <th className="font-semibold">5</th>
              </tr>
            </thead>
            <tbody>
              {SYMBOLS.map((symbol) => (
                <PayRow key={symbol} symbol={symbol} pays={LINE_PAYS[symbol].map((pay) => pay * lineBet)} />
              ))}
              <PayRow symbol="*" note="anywhere" pays={BONUS_PAYS.map((pay) => pay * bet)} />
            </tbody>
          </table>

          <ul className="mt-3 mb-0 list-disc space-y-1 pl-5 text-sm text-[#e7dcc8]">
            <li>Wild stands in for any symbol except the bonus chip. It is only on the middle three reels.</li>
            <li>Three or more bonus chips also give {FREE_SPINS} free spins, where every win pays double.</li>
            <li>Over many spins the machine pays back about 96% of what is bet.</li>
          </ul>

          <h3 className="mt-4 mb-2 text-sm font-semibold text-[#a89b86]">The {LINES.length} lines, all played on every spin</h3>
          <ol className="m-0 grid list-none grid-cols-5 gap-2 p-0">
            {LINES.map((rows, line) => (
              <li key={line} aria-label={`Line ${line + 1}`}>
                <svg viewBox={`0 0 ${REELS} ${ROWS}`} className="block w-full rounded bg-[#1d212a]">
                  {rows.map((row, reel) => (
                    <rect key={reel} x={reel + 0.08} y={row + 0.08} width="0.84" height="0.84" rx="0.15" fill={LINE_COLORS[line]} />
                  ))}
                </svg>
              </li>
            ))}
          </ol>
        </div>
      </dialog>
    </>
  );
}

function PayRow({ symbol, pays, note }: { symbol: LineSymbol | '*'; pays: number[]; note?: string }) {
  return (
    <tr className="border-t border-white/10">
      <th className="py-1 text-left font-semibold">
        <span className="flex items-center gap-2.5">
          <span className="rounded-lg border border-[#e4c36a]/30 bg-[#1b0f2e] p-1">
            <SymbolIcon symbol={symbol} className="block size-8" />
          </span>
          <span>
            {SYMBOL_NAMES[symbol]}
            {note && <span className="block text-xs font-normal text-[#a89b86]">{note}</span>}
          </span>
        </span>
      </th>
      {pays.map((pay, i) => (
        <td key={i} className="font-bold text-[#e4c36a]">
          {formatChips(pay)}
        </td>
      ))}
    </tr>
  );
}
