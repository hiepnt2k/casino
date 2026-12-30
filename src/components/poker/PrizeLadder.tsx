'use client';

import { useRef, useState } from 'react';
import { formatMoney, formatPlace } from '@/lib/poker/format';
import type { GameState } from '@/lib/poker/types';
import { isSeated } from '@/stores/pokerStore';
import { useWalletStore } from '@/stores/walletStore';

/** Payouts by place, opened from the header. Places already taken show who took them. */
export function PrizeLadder({ state, onRestart }: { state: GameState; onRestart: () => void }) {
  const box = useRef<HTMLDetailsElement>(null);
  const balance = useWalletStore((s) => s.balance);
  const [confirming, setConfirming] = useState(false);
  const left = state.players.length - state.finishes.filter((f) => f.place > 1).length;

  return (
    <details
      ref={box}
      className="relative"
      onToggle={() => setConfirming(false)}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && box.current) box.current.open = false;
      }}
      onBlur={(event) => {
        if (box.current && !box.current.contains(event.relatedTarget)) box.current.open = false;
      }}
    >
      <summary className="cursor-pointer list-none rounded-full border border-[#e4c36a]/45 px-3 py-0.5 font-bold whitespace-nowrap text-[#f0d78c] hover:border-[#e4c36a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f0d78c] [&::-webkit-details-marker]:hidden">
        Prizes
      </summary>
      <div className="absolute top-[calc(100%+8px)] right-0 z-20 w-64 rounded-2xl border border-[#e4c36a]/45 bg-[#12151b] p-3 shadow-[0_18px_40px_rgba(0,0,0,0.6)]">
        <p className="m-0 mb-1 px-2 text-[#a89b86] sm:hidden">
          Your balance <strong className="text-[#f0d78c]">{formatMoney(balance)}</strong>
        </p>
        <p className="m-0 mb-1.5 px-2 text-[#a89b86]">
          {left} left, next out wins <strong className="text-[#f6f1e7]">{formatMoney(state.prizes[left - 1] ?? 0)}</strong>
        </p>
        <ol className="m-0 list-none p-0">
          {state.prizes.map((prize, i) => {
            const taken = state.finishes.filter((f) => f.place === i + 1);
            const names = taken.map((f) => state.players.find((p) => p.id === f.playerId)?.name).join(', ');
            const next = i === left - 1 && left > 1;
            return (
              <li
                key={prize}
                className={`flex items-baseline gap-2 rounded-lg px-2 py-0.5 ${next ? 'bg-[#e4c36a]/15' : ''} ${i >= left ? 'text-[#a89b86]' : ''}`}
              >
                <span className="w-8 shrink-0 font-bold">{formatPlace(i + 1)}</span>
                <span className="min-w-0 flex-1 truncate">{names}</span>
                <span className="font-bold text-[#e4c36a] tabular-nums">{formatMoney(prize)}</span>
              </li>
            );
          })}
        </ol>
        {state.handNumber > 0 && (
          <button
            type="button"
            className="mt-2 min-h-10 w-full cursor-pointer rounded-xl border border-[#e4c36a]/45 font-bold text-[#f0d78c] hover:border-[#e4c36a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f0d78c]"
            // Safari does not focus clicked buttons, and losing focus closes this box before the click lands.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              if (!confirming) {
                setConfirming(true);
                return;
              }
              onRestart();
              if (box.current) box.current.open = false;
            }}
          >
            {confirming ? (isSeated(state) ? 'Give up your buy-in? Press again' : 'Start over? Press again') : 'New game'}
          </button>
        )}
      </div>
    </details>
  );
}
