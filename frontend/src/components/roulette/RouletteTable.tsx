'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useHydrated } from '@/hooks/useHydrated';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { formatMoney } from '@/lib/poker/format';
import { MIN_BET, totalBet } from '@/lib/roulette/engine';
import { SPOTS, colorOf, odds, type Spot } from '@/lib/roulette/spots';
import { betsOf, useRouletteStore } from '@/stores/rouletteStore';
import { useWalletStore } from '@/stores/walletStore';
import { CHIP_VALUES, Chip, formatChips } from '../blackjack/Chip';
import { OutOfMoney } from '../OutOfMoney';
import { RulesButton } from '../rules/RulesButton';
import { SoundButton } from '../SoundButton';
import { GOLD, PLAIN, button, focus } from '../tableButtons';
import { BetBoard } from './BetBoard';
import { Wheel } from './Wheel';
import { POCKET_FILL } from './colors';

/** The ball lands at 80% of the wheel animation in globals.css, which lasts this long. */
const SPIN_MS = 6000;

export function RouletteTable() {
  const hydrated = useHydrated();
  const { game, chip, placed, chooseChip, place, undo, clear, spin, stop, changeBet } = useRouletteStore();
  const balance = useWalletStore((s) => s.balance);
  const [pointed, setPointed] = useState<Spot | null>(null);
  // Room for the wheel next to the table, or above it. Otherwise the wheel takes over while it spins.
  const beside = useMediaQuery('(min-width: 960px) and (min-height: 520px)');
  const above = useMediaQuery('(min-width: 641px) and (max-width: 959px) and (min-height: 760px)');
  const upright = useMediaQuery('(max-width: 640px) and (orientation: portrait)');
  // Phones held sideways: the controls move beside the table, which needs all the height.
  const sideways = useMediaQuery('(orientation: landscape) and (max-height: 480px)');

  const betting = game.phase === 'betting';
  const spinning = game.phase === 'spinning';
  const settled = game.phase === 'settled';
  const broke = !spinning && balance < MIN_BET;
  const chips = useMemo(() => betsOf(placed), [placed]);
  const bets = betting ? chips : game.bets;
  const total = totalBet(bets);
  const short = total > balance;

  useEffect(() => {
    if (!spinning) return;
    const t = window.setTimeout(stop, SPIN_MS);
    return () => window.clearTimeout(t);
  }, [spinning, game.round, stop]);

  // The saved game is only known in the browser.
  if (!hydrated) return <div className="h-dvh bg-[#090b10]" />;

  const last = placed.at(-1);
  const shown = pointed ?? (last ? SPOTS.get(last.spot) : null);
  let message = 'Pick a chip, then tap the table to bet.';
  if (broke) message = 'You are out of money.';
  else if (spinning) message = 'No more bets.';
  else if (short) message = 'These bets are more than your balance.';
  else if (shown) message = `${shown.label} pays ${odds(shown)} to 1.`;

  const roomy = beside || above;
  const wheel = (
    <Wheel
      round={game.round}
      spinning={spinning}
      result={game.result}
      previous={game.history[spinning ? 0 : 1] ?? null}
    />
  );

  return (
    <div className="flex h-dvh max-h-dvh flex-col overflow-hidden bg-[#090b10] text-[#f6f1e7]">
      <header className="mx-auto flex w-full max-w-[1240px] shrink-0 items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/"
            aria-label="Back to games"
            className="grid size-10 place-items-center rounded-xl bg-[linear-gradient(160deg,#f0d78c,#b8892d)] text-lg font-extrabold text-[#1a1408]"
          >
            0
          </Link>
          <h1 className="min-w-0 truncate pb-0.5 font-display text-[1.7rem] leading-none font-bold max-[380px]:sr-only">Roulette</h1>
        </div>
        <div className="flex items-center gap-3">
          <dl className="m-0 flex items-baseline gap-2">
            <dt className="text-sm text-[#a89b86] max-[400px]:sr-only">Balance</dt>
            <dd className="m-0 text-xl font-extrabold text-[#f0d78c] tabular-nums">{formatMoney(balance)}</dd>
          </dl>
          <SoundButton game="roulette" />
          <RulesButton game="roulette" />
        </div>
      </header>

      <History numbers={game.history} />

      <div className={`flex min-h-0 flex-1 ${sideways ? 'pb-2' : 'flex-col'}`}>
        <main className="mx-auto min-h-0 w-full max-w-[1240px] min-w-0 flex-1 px-2 sm:px-4">
          <div
            className={`flex h-full items-center justify-center gap-5 rounded-[28px] border-[10px] border-[#4d3220] bg-[radial-gradient(ellipse_at_50%_30%,#178a52_0%,#0d6a3e_45%,#07452a_100%)] p-3 shadow-[inset_0_0_0_2px_rgba(228,195,106,0.4),inset_0_0_60px_rgba(0,0,0,0.35)] max-sm:rounded-[20px] max-sm:border-[5px] max-sm:p-2 ${beside ? 'px-5' : 'flex-col'}`}
          >
            {roomy && <div className={`grid min-h-0 place-items-center ${beside ? 'h-full w-[31%]' : 'w-full flex-[1.2]'}`}>{wheel}</div>}
            {!roomy && spinning ? (
              <div className="grid h-full w-full place-items-center">{wheel}</div>
            ) : (
              <div className={`min-h-0 min-w-0 ${beside ? 'h-full flex-1' : 'w-full flex-1'}`}>
                <BetBoard
                  bets={bets}
                  result={settled ? game.result : null}
                  upright={Boolean(upright)}
                  onPlace={betting && !broke ? place : null}
                  onPoint={setPointed}
                />
              </div>
            )}
          </div>
        </main>

        <section
          aria-label="Controls"
          className={`flex shrink-0 flex-col items-center justify-center gap-2.5 pb-3 ${sideways ? 'w-[236px] pr-3' : 'mx-auto min-h-[138px] w-full max-w-[760px] px-3 pt-2 max-sm:min-h-[158px]'}`}
        >
          <div className="grid min-h-7 place-items-center text-center" role="status" aria-live="polite">
            {settled && !broke && game.result !== null ? (
              <Result number={game.result} net={game.net} />
            ) : (
              <p className="m-0 text-[0.95rem] leading-tight font-semibold text-[#e7dcc8]">{message}</p>
            )}
          </div>

          {broke && <OutOfMoney />}

          {betting && !broke && (
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
              <div className="flex gap-2" role="group" aria-label="Chip to bet with">
                {CHIP_VALUES.map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-label={`Chip of ${value}`}
                    aria-pressed={chip === value}
                    disabled={total + value > balance}
                    onClick={() => chooseChip(value)}
                    className={`cursor-pointer rounded-full transition enabled:hover:-translate-y-1 disabled:cursor-not-allowed disabled:opacity-35 ${chip === value ? '-translate-y-1 ring-[3px] ring-[#f0d78c] ring-offset-2 ring-offset-[#090b10]' : ''} ${focus}`}
                  >
                    <Chip value={value} size={48} />
                  </button>
                ))}
              </div>
              <div className={`flex gap-2 ${sideways ? 'flex-wrap justify-center' : ''}`}>
                <button type="button" className={`${button} ${PLAIN} max-sm:px-4`} disabled={total === 0} onClick={undo}>
                  Undo
                </button>
                <button type="button" className={`${button} ${PLAIN} max-sm:px-4`} disabled={total === 0} onClick={clear}>
                  Clear
                </button>
                <button type="button" className={`${button} ${GOLD} min-w-[112px]`} disabled={total < MIN_BET || short} onClick={spin}>
                  {total > 0 ? `Spin ${formatChips(total)}` : 'Spin'}
                </button>
              </div>
            </div>
          )}

          {spinning && <div className="h-11" />}

          {settled && !broke && (
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" className={`${button} ${short ? GOLD : PLAIN}`} onClick={changeBet}>
                Change bet
              </button>
              {!short && (
                <button type="button" className={`${button} ${GOLD}`} onClick={spin}>
                  Spin again for {formatChips(total)}
                </button>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Result({ number, net }: { number: number; net: number }) {
  const color = colorOf(number);
  let outcome = 'Even';
  if (net > 0) outcome = `You win ${formatChips(net)}`;
  if (net < 0) outcome = `You lose ${formatChips(-net)}`;
  return (
    <p className="m-0 flex animate-status items-center gap-3 text-lg leading-none font-extrabold">
      <span
        className="grid h-8 min-w-10 place-items-center rounded-lg border border-[#f0d78c] px-2 text-white tabular-nums"
        style={{ background: POCKET_FILL[color] }}
      >
        {number}
      </span>
      <span className="text-[#e7dcc8] capitalize">{number === 0 ? 'Zero' : color}</span>
      <span className={net > 0 ? 'text-[#a7f3c3]' : net < 0 ? 'text-[#ffc2c2]' : 'text-[#f7f2e8]'}>{outcome}</span>
    </p>
  );
}

/** Recent numbers, newest first. */
function History({ numbers }: { numbers: number[] }) {
  return (
    <ol
      aria-label="Recent numbers, newest first"
      className="mx-auto mt-0 mb-2 flex h-7 w-full max-w-[1240px] shrink-0 list-none gap-1 overflow-hidden px-4 sm:px-5 [@media(max-height:480px)]:hidden"
    >
      {numbers.map((n, index) => (
        <li
          key={numbers.length - index}
          className={`grid w-8 shrink-0 place-items-center rounded-md text-sm font-extrabold text-white tabular-nums ${index === 0 ? 'ring-2 ring-[#f0d78c] ring-inset' : 'opacity-80'}`}
          style={{ background: POCKET_FILL[colorOf(n)] }}
        >
          {n}
        </li>
      ))}
    </ol>
  );
}
