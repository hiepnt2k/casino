'use client';

import Link from 'next/link';
import { useEffect, useMemo } from 'react';
import { useHydrated } from '@/hooks/useHydrated';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { formatChips } from '@/lib/poker/format';
import { BETS, playableBet } from '@/lib/slots/engine';
import { SPIN_MS } from '@/lib/slots/timing';
import { useSlotsStore } from '@/stores/slotsStore';
import { useWalletStore } from '@/stores/walletStore';
import { OutOfMoney } from '../OutOfMoney';
import { RulesButton } from '../rules/RulesButton';
import { SoundButton } from '../SoundButton';
import { Cabinet } from './Cabinet';
import { PayTable } from './PayTable';
import { SymbolDefs } from './SymbolIcon';

const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f0d78c]';

const CHIP_COLORS: Record<number, string> = {
  10: '#1f5fbf',
  20: '#1c7a45',
  50: '#b3262e',
  100: '#23262e',
  200: '#6a3aa8',
};

export function SlotMachine() {
  const hydrated = useHydrated();
  const stillReels = useMediaQuery('(prefers-reduced-motion: reduce)');
  const { game: saved, chooseBet, spin, stop } = useSlotsStore();
  const balance = useWalletStore((s) => s.balance);
  const game = useMemo(() => ({ ...saved, bankroll: balance }), [saved, balance]);
  const { spinning, freeLeft, payout } = game;
  const bet = playableBet(game);
  const inFreeSpins = freeLeft > 0 || (game.free && spinning);
  const broke = !spinning && bet === 0;

  useEffect(() => {
    if (!spinning) return;
    const t = window.setTimeout(stop, stillReels ? 400 : SPIN_MS + 80);
    return () => window.clearTimeout(t);
  }, [spinning, game.round, stillReels, stop]);

  // Free spins play themselves, with time to read each win.
  useEffect(() => {
    if (spinning || freeLeft === 0) return;
    const t = window.setTimeout(spin, payout > 0 ? 2200 : 900);
    return () => window.clearTimeout(t);
  }, [spinning, freeLeft, payout, game.round, spin]);

  useEffect(() => {
    if (broke) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key !== ' ' && event.key !== 'Enter') return;
      // A focused button or link already answers to these keys itself.
      if (event.target instanceof Element && event.target.closest('button, a, dialog')) return;
      event.preventDefault();
      (spinning ? stop : spin)();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [broke, spinning, spin, stop]);

  // The saved game is only known in the browser.
  if (!hydrated) return <div className="h-dvh bg-[#090b10]" />;

  return (
    <div className="relative isolate flex h-dvh max-h-dvh flex-col overflow-hidden bg-[#090b10] text-[#f6f1e7]">
      <div aria-hidden className="absolute inset-0 -z-10 bg-[url(/casino-bg.jpg)] bg-cover bg-center blur-[3px]" />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_60%_55%_at_50%_45%,rgba(120,20,50,0.45),rgba(9,5,12,0.82))]"
      />
      <SymbolDefs />
      <header className="slots-header mx-auto flex w-full max-w-[1120px] shrink-0 items-center justify-between gap-3 px-4 py-2">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/"
            aria-label="Back to games"
            className={`grid size-10 place-items-center rounded-xl bg-[linear-gradient(160deg,#f0d78c,#b8892d)] text-lg font-extrabold text-[#1a1408] ${focus}`}
          >
            7
          </Link>
          <h1 className="min-w-0 truncate pb-0.5 font-display text-[1.7rem] leading-none font-bold max-[380px]:sr-only">Slots</h1>
        </div>
        <div className="flex items-center gap-3">
          <PayTable bet={bet || game.bet} />
          <SoundButton game="slots" />
          <RulesButton game="slots" />
        </div>
      </header>

      <div className="slots-body flex min-h-0 flex-1 flex-col">
        <main className="slots-stage grid min-h-0 flex-1 place-items-center">
          <Cabinet
            game={game}
            bet={bet || game.bet}
            inFreeSpins={inFreeSpins}
            still={stillReels === true}
            onPull={spinning ? stop : spin}
          />
        </main>

        <section
          aria-label="Controls"
          className="slots-controls relative mx-auto flex w-full max-w-[760px] shrink-0 flex-col items-center gap-1.5 px-3 pt-1 pb-3"
        >
          <p
            className="m-0 flex h-8 items-center text-center text-[0.95rem] font-semibold text-[#f3e6c8]"
            role="status"
            aria-live="polite"
          >
            {broke ? 'You are out of money.' : game.message}
            {payout > 0 && <span className="sr-only"> You win {formatChips(payout)}.</span>}
          </p>

          {broke ? (
            <OutOfMoney />
          ) : (
            <div className="slots-buttons flex w-full items-center justify-center gap-x-8 gap-y-1.5 max-sm:flex-col">
              {inFreeSpins ? (
                <dl className="m-0 flex min-h-14 items-center gap-6 rounded-2xl bg-black/45 px-5">
                  <div className="flex items-baseline gap-2">
                    <dt className="text-sm text-[#a89b86]">Free spins left</dt>
                    <dd className="m-0 text-xl font-extrabold text-[#d9b3ff] tabular-nums">{freeLeft}</dd>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <dt className="text-sm text-[#a89b86]">Won</dt>
                    <dd className="m-0 text-xl font-extrabold text-[#f0d78c] tabular-nums">{formatChips(game.freeWon)}</dd>
                  </div>
                </dl>
              ) : (
                <div role="group" aria-label="Bet" className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
                  {BETS.map((value) => (
                    <BetChip
                      key={value}
                      value={value}
                      chosen={value === bet}
                      disabled={spinning || value > game.bankroll}
                      onClick={() => chooseBet(value)}
                    />
                  ))}
                </div>
              )}
              <button type="button" className={`slots-spin-button shrink-0 cursor-pointer rounded-full text-xl font-extrabold text-white [text-shadow:0_2px_4px_rgba(0,0,0,0.6)] transition hover:brightness-115 active:scale-95 ${focus}`} onClick={spinning ? stop : spin}>
                {spinning ? 'Stop' : 'Spin'}
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function BetChip({ value, chosen, disabled, onClick }: { value: number; chosen: boolean; disabled: boolean; onClick: () => void }) {
  const color = CHIP_COLORS[value];
  return (
    <button
      type="button"
      aria-label={`Bet ${value}`}
      aria-pressed={chosen}
      disabled={disabled}
      onClick={onClick}
      className={`slots-chip grid shrink-0 cursor-pointer place-items-center rounded-full transition disabled:cursor-not-allowed ${chosen ? '-translate-y-1 shadow-[0_0_0_3px_#ffe48a,0_0_18px_rgba(255,200,80,0.8)]' : 'shadow-[0_4px_8px_rgba(0,0,0,0.55)] enabled:hover:-translate-y-1 disabled:opacity-40'} ${focus}`}
      style={{ background: `repeating-conic-gradient(from -11deg, #f4efe3 0 22deg, ${color} 0 60deg)` }}
    >
      <span
        className="grid size-[74%] place-items-center rounded-full border border-dashed border-white/60 font-extrabold text-white tabular-nums"
        style={{ background: color }}
      >
        {value}
      </span>
    </button>
  );
}
