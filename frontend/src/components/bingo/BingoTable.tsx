'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useHydrated } from '@/hooks/useHydrated';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { DRAWS, LETTERS, MAX_CARDS, MIN_BET, readCard, type BingoState, type PrizeId } from '@/lib/bingo/engine';
import { formatMoney } from '@/lib/poker/format';
import { useBingoStore } from '@/stores/bingoStore';
import { useWalletStore } from '@/stores/walletStore';
import { CHIP_VALUES, Chip, formatChips } from '../blackjack/Chip';
import { OutOfMoney } from '../OutOfMoney';
import { RulesButton } from '../rules/RulesButton';
import { SoundButton } from '../SoundButton';
import { GOLD, PLAIN, button, focus } from '../tableButtons';
import { Ball, BALL_COLORS } from './Ball';
import { BallGlobe } from './BallGlobe';
import { BingoCard } from './BingoCard';
import { PrizeTable } from './PrizeTable';

/** Time between two balls. */
const BALL_MS = 560;

export function BingoTable() {
  const hydrated = useHydrated();
  const { game, count, chip, chooseChip, chooseCount, swapCards, play, next, skip } = useBingoStore();
  const balance = useWalletStore((s) => s.balance);
  // Where the globe fits: next to the cards, or above them.
  const beside = useMediaQuery('(min-width: 960px) and (min-height: 520px)');
  const above = useMediaQuery('(max-width: 959px) and (min-height: 760px)');
  // Phones held sideways: the controls move beside the cards, which need all the height.
  const sideways = useMediaQuery('(orientation: landscape) and (max-height: 480px)');

  const { phase, shown } = game;
  const drawing = phase === 'drawing';

  useEffect(() => {
    if (!drawing) return;
    const t = window.setTimeout(next, BALL_MS);
    return () => window.clearTimeout(t);
  }, [drawing, shown, next]);

  // The saved cards are only known in the browser.
  if (!hydrated) return <div className="h-dvh bg-[#090b10]" />;

  const balls = game.balls.slice(0, shown);
  const called = new Set(balls);
  const cards = game.cards.slice(0, count);
  const cost = count * chip;
  const broke = !drawing && balance < MIN_BET;
  const won = new Set<PrizeId>();
  for (const card of cards) {
    const { prize } = readCard(card, called);
    if (prize) won.add(prize.id);
  }

  const globe = <BallGlobe called={balls} blowing={drawing} />;

  return (
    <div className="flex h-dvh max-h-dvh flex-col overflow-hidden bg-[#090b10] text-[#f6f1e7]">
      <header className="mx-auto flex w-full max-w-[1240px] shrink-0 items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/" aria-label="Back to games" className="grid size-10 place-items-center rounded-xl bg-[linear-gradient(160deg,#f0d78c,#b8892d)]">
            <span className="grid size-7 place-items-center rounded-full border-[5px] border-[#1a1408] bg-[#fffaf0] text-xs leading-none font-extrabold text-[#1a1408]">B</span>
          </Link>
          <h1 className="min-w-0 truncate pb-0.5 font-display text-[1.7rem] leading-none font-bold max-[380px]:sr-only">Bingo</h1>
        </div>
        <div className="flex items-center gap-3">
          <dl className="m-0 flex items-baseline gap-2">
            <dt className="text-sm text-[#a89b86] max-[400px]:sr-only">Balance</dt>
            <dd className="m-0 text-xl font-extrabold text-[#f0d78c] tabular-nums">{formatMoney(balance)}</dd>
          </dl>
          <SoundButton game="bingo" />
          <RulesButton game="bingo" />
        </div>
      </header>

      <div className={`flex min-h-0 flex-1 ${sideways ? 'pb-2' : 'flex-col'}`}>
        <main className="mx-auto min-h-0 w-full max-w-[1240px] min-w-0 flex-1 px-2 sm:px-4">
          <div className="bingo-hall flex h-full gap-5 rounded-[28px] p-4 max-sm:rounded-[20px] max-sm:p-2 [@media(max-height:480px)]:p-2">
            <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 max-sm:gap-2 [@media(max-height:480px)]:gap-2">
              {above && (
                <div className="flex h-[24%] max-h-[230px] min-h-[132px] shrink-0 items-center justify-center gap-5 max-sm:gap-3">
                  <div className="aspect-square h-full shrink-0">{globe}</div>
                  <Calls balls={balls} recent={3} large />
                </div>
              )}
              <PrizeTable won={won} />
              {!beside && !above && !sideways && <Calls balls={balls} recent={5} />}
              <div className="bingo-stage min-h-0 flex-1">
                <div className="bingo-cards" data-count={count}>
                  {cards.map((card, i) => (
                    <BingoCard key={i} card={card} index={i} called={called} stake={drawing || phase === 'done' ? game.stake : chip} drawing={drawing} />
                  ))}
                </div>
              </div>
            </div>
            {beside && (
              <aside className="flex w-[30%] max-w-[350px] shrink-0 flex-col items-center gap-3">
                <div className="min-h-0 w-full flex-1">{globe}</div>
                <Calls balls={balls} recent={3} large />
                <CallBoard called={called} />
              </aside>
            )}
          </div>
        </main>

        <section
          aria-label="Controls"
          className={`flex shrink-0 flex-col items-center justify-center gap-2.5 pb-3 ${sideways ? 'w-[236px] pr-3' : 'mx-auto min-h-[122px] w-full max-w-[860px] px-2 pt-2 max-sm:min-h-[158px]'}`}
        >
          {sideways && <Calls balls={balls} recent={3} />}
          <div className="grid min-h-6 place-items-center text-center" role="status" aria-live="polite">
            <Status state={game} broke={broke} short={cost > balance} count={count} />
          </div>

          {broke ? (
            <OutOfMoney />
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 max-sm:gap-x-2">
              <div className="flex gap-2 max-[350px]:gap-1" role="group" aria-label="Price of one card">
                {CHIP_VALUES.map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-label={`Cards at ${value}`}
                    aria-pressed={chip === value}
                    disabled={drawing || value > balance}
                    onClick={() => chooseChip(value)}
                    className={`cursor-pointer rounded-full transition enabled:hover:-translate-y-1 disabled:cursor-not-allowed disabled:opacity-35 ${chip === value ? '-translate-y-1 ring-[3px] ring-[#f0d78c] ring-offset-2 ring-offset-[#090b10]' : ''} ${focus}`}
                  >
                    <Chip value={value} size={44} />
                  </button>
                ))}
              </div>
              <div className="flex items-center rounded-xl border border-[#e4c36a]/35" role="group" aria-label="Number of cards">
                <Step label="One card less" disabled={drawing || count === 1} onClick={() => chooseCount(count - 1)}>
                  −
                </Step>
                <span className="w-11 text-center text-[0.7rem] leading-none text-[#a89b86]">
                  <span className="block text-lg leading-none font-extrabold text-[#f6f1e7] tabular-nums">{count}</span>
                  {count === 1 ? 'card' : 'cards'}
                </span>
                <Step label="One card more" disabled={drawing || count === MAX_CARDS} onClick={() => chooseCount(count + 1)}>
                  +
                </Step>
              </div>
              <div className="flex gap-2">
                <button type="button" className={`${button} ${PLAIN} whitespace-nowrap max-sm:px-4 ${sideways ? 'px-3' : ''}`} disabled={drawing} onClick={swapCards}>
                  New cards
                </button>
                {drawing ? (
                  <button type="button" className={`${button} ${GOLD} ${sideways ? '' : 'min-w-[124px]'} whitespace-nowrap`} onClick={skip}>
                    Skip
                  </button>
                ) : (
                  <button type="button" className={`${button} ${GOLD} ${sideways ? '' : 'min-w-[124px]'} whitespace-nowrap`} disabled={cost > balance} onClick={play}>
                    Play {formatChips(cost)}
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Step({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`grid h-11 w-10 cursor-pointer place-items-center rounded-xl text-2xl leading-none font-bold text-[#f0d78c] disabled:cursor-not-allowed disabled:opacity-30 max-[350px]:w-7 ${focus}`}
    >
      {children}
    </button>
  );
}

function Status({ state, broke, short, count }: { state: BingoState; broke: boolean; short: boolean; count: number }) {
  const { phase, shown, paid, net } = state;
  let text = `${DRAWS} balls are drawn. Complete a line to win.`;
  if (broke) text = 'You are out of money.';
  else if (phase === 'drawing') text = shown === 0 ? 'Eyes down. First ball coming up.' : `Ball ${shown} of ${DRAWS}`;
  else if (phase === 'done') {
    return (
      <p className="m-0 flex animate-status flex-wrap items-baseline justify-center gap-x-3 leading-tight font-bold">
        <span className={paid > 0 ? 'text-xl font-extrabold text-[#f0d78c]' : 'text-[0.95rem] text-[#e7dcc8]'}>
          {paid > 0 ? `Bingo! Pays ${formatChips(paid)}` : 'No bingo this time.'}
        </span>
        <span className={`text-lg tabular-nums ${net > 0 ? 'text-[#a7f3c3]' : net < 0 ? 'text-[#ffc2c2]' : ''}`}>
          {net > 0 ? '+' : net < 0 ? '−' : ''}
          {formatChips(Math.abs(net))}
        </span>
      </p>
    );
  } else if (short) text = `Your balance does not cover ${count === 1 ? 'this card' : 'these cards'}.`;
  return <p className="m-0 text-[0.95rem] leading-tight font-semibold text-[#e7dcc8] tabular-nums">{text}</p>;
}

/** The ball that just came out, with the ones before it. */
function Calls({ balls, recent, large = false }: { balls: number[]; recent: number; large?: boolean }) {
  const last = balls.at(-1);
  const before = balls.slice(0, -1).slice(-recent).reverse();
  return (
    <div className={`flex shrink-0 items-center justify-center ${large ? 'h-[92px] gap-3 max-sm:gap-2' : 'h-[54px] gap-2'}`}>
      {last === undefined ? (
        <span className={`rounded-full border-2 border-dashed border-[#e4c36a]/35 ${large ? 'size-[88px] max-sm:size-[76px]' : 'size-[52px]'}`} aria-hidden />
      ) : (
        <Ball key={balls.length} number={last} className={`bingo-ball-in ${large ? 'text-[88px] max-sm:text-[76px]' : 'text-[52px]'}`} />
      )}
      {before.map((number, i) => (
        <span key={number} className={large && i > 1 ? 'max-sm:hidden' : ''} style={{ opacity: 1 - i * 0.16 }}>
          <Ball number={number} className={large ? 'text-[46px]' : 'text-[38px]'} />
        </span>
      ))}
    </div>
  );
}

/** All 75 numbers, lit as they are called. */
function CallBoard({ called }: { called: Set<number> }) {
  return (
    <div className="grid w-full gap-[3px]" role="img" aria-label={`${called.size} numbers called`}>
      {LETTERS.map((letter, i) => (
        <div key={letter} className="grid grid-cols-16 gap-[2px]">
          <span className="grid aspect-square place-items-center rounded text-xs leading-none font-extrabold text-white" style={{ background: BALL_COLORS[i][1] }}>
            {letter}
          </span>
          {Array.from({ length: 15 }, (_, k) => i * 15 + k + 1).map((number) => (
            <span
              key={number}
              className={`grid aspect-square place-items-center rounded text-[0.66rem] leading-none font-bold tabular-nums ${called.has(number) ? 'bg-[#f0d78c] text-[#1a1408]' : 'bg-black/30 text-[#9d93a8]'}`}
            >
              {number}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
