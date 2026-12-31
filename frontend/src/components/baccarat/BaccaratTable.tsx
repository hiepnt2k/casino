'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import {
  MIN_BET,
  handTotal,
  nextDraw,
  totalBet,
  winnerOf,
  type BacSide,
  type BacState,
} from '@/lib/baccarat/engine';
import { useHydrated } from '@/hooks/useHydrated';
import { formatMoney } from '@/lib/poker/format';
import { currentBets, useBaccaratStore } from '@/stores/baccaratStore';
import { useWalletStore } from '@/stores/walletStore';
import { CHIP_VALUES, Chip, formatChips } from '../blackjack/Chip';
import { OutOfMoney } from '../OutOfMoney';
import { RulesButton } from '../rules/RulesButton';
import { SoundButton } from '../SoundButton';
import { CardView } from '../poker/CardView';
import { GOLD, PLAIN, button, focus } from '../tableButtons';
import { BetSpots } from './BetSpots';
import { BigRoad } from './BigRoad';

export function BaccaratTable() {
  const hydrated = useHydrated();
  const { game, chip, placed, chooseChip, place, undo, clear, deal, dealerMove, changeBet } = useBaccaratStore();
  const balance = useWalletStore((s) => s.balance);

  const betting = game.phase === 'betting';
  const settled = game.phase === 'settled';
  const broke = game.phase !== 'dealing' && balance < MIN_BET;
  const bets = betting ? currentBets(placed) : game.bets;
  const total = totalBet(bets);
  const short = total > balance;

  useEffect(() => {
    if (game.phase !== 'dealing') return;
    // Time for the cards to land, then a beat of suspense before a third card.
    let wait = 900;
    if (game.turned === 0) wait = 1200;
    else if (game.turned === 2 && nextDraw(game.player, game.banker)) wait = 1300;
    const t = window.setTimeout(dealerMove, wait);
    return () => window.clearTimeout(t);
  }, [game, dealerMove]);

  // The saved game is only known in the browser.
  if (!hydrated) return <div className="h-dvh bg-[#090b10]" />;

  let message = game.message;
  if (broke) message = 'You are out of money.';
  else if (betting && short) message = 'These bets are more than your balance.';

  return (
    <div className="flex h-dvh max-h-dvh flex-col overflow-hidden bg-[#090b10] text-[#f6f1e7]">
      <header className="mx-auto flex w-full max-w-[1120px] shrink-0 items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/"
            aria-label="Back to games"
            className="grid size-10 place-items-center rounded-xl bg-[linear-gradient(160deg,#f0d78c,#b8892d)] text-lg font-extrabold text-[#1a1408]"
          >
            9
          </Link>
          <h1 className="min-w-0 truncate pb-0.5 font-display text-[1.7rem] leading-none font-bold max-[380px]:sr-only">Baccarat</h1>
        </div>
        <div className="flex items-center gap-3">
          <dl className="m-0 flex items-baseline gap-2">
            <dt className="text-sm text-[#a89b86] max-[400px]:sr-only">Balance</dt>
            <dd className="m-0 text-xl font-extrabold text-[#f0d78c] tabular-nums">{formatMoney(balance)}</dd>
          </dl>
          <SoundButton game="baccarat" />
          <RulesButton game="baccarat" />
        </div>
      </header>

      <BigRoad history={game.history} />

      <main className="mx-auto min-h-0 w-full max-w-[1120px] flex-1 px-2 sm:px-4">
        <div className="bac-felt h-full rounded-[28px] border-[10px] border-[#4d3220] bg-[radial-gradient(ellipse_at_50%_30%,#178a52_0%,#0d6a3e_45%,#07452a_100%)] shadow-[inset_0_0_0_2px_rgba(228,195,106,0.4),inset_0_0_60px_rgba(0,0,0,0.35)] max-sm:rounded-[24px] max-sm:border-[6px]">
          <div className="bac-layout h-full">
            <div className="bac-hands grid grid-cols-2">
              <Hand side="player" state={game} />
              <Hand side="banker" state={game} />
            </div>
            <div className="bac-result grid place-items-center">{settled && <Result state={game} />}</div>
            <BetSpots bets={bets} returned={settled ? game.returned : null} onPlace={betting && !broke ? place : null} />
          </div>
        </div>
      </main>

      <section
        aria-label="Controls"
        className="bac-controls mx-auto flex min-h-[138px] w-full max-w-[760px] shrink-0 flex-col items-center justify-center gap-2.5 px-3 pt-2 pb-3 max-sm:min-h-[158px]"
      >
        <p className="m-0 text-center text-[0.95rem] leading-tight font-semibold text-[#e7dcc8]" role="status" aria-live="polite">
          {message}
        </p>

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
            <div className="flex gap-2">
              <button type="button" className={`${button} ${PLAIN} max-sm:px-4`} disabled={total === 0} onClick={undo}>
                Undo
              </button>
              <button type="button" className={`${button} ${PLAIN} max-sm:px-4`} disabled={total === 0} onClick={clear}>
                Clear
              </button>
              <button type="button" className={`${button} ${GOLD} min-w-[112px]`} disabled={total < MIN_BET || short} onClick={deal}>
                {total > 0 ? `Deal ${formatChips(total)}` : 'Deal'}
              </button>
            </div>
          </div>
        )}

        {game.phase === 'dealing' && <div className="h-11" />}

        {settled && !broke && (
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" className={`${button} ${short ? GOLD : PLAIN}`} onClick={changeBet}>
              Change bet
            </button>
            {!short && (
              <button type="button" className={`${button} ${GOLD}`} onClick={deal}>
                Deal again for {formatChips(total)}
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function Hand({ side, state }: { side: BacSide; state: BacState }) {
  const cards = state[side];
  const turned = state.turned >= (side === 'player' ? 1 : 2);
  const won = state.phase === 'settled' && winnerOf(state.player, state.banker) === side;
  const name = side === 'player' ? 'Player' : 'Banker';
  return (
    <section aria-label={`${name} hand`} className="flex min-w-0 flex-col items-center justify-center gap-2">
      <h2
        className={`m-0 flex items-center gap-2 rounded-full px-3 py-0.5 text-base font-extrabold transition-colors ${won ? 'bg-[#f0d78c] text-[#1a1408]' : side === 'player' ? 'bg-[#1d4f9c] text-white' : 'bg-[#8f2430] text-white'}`}
      >
        {name}
        {turned && <span className="text-lg leading-tight tabular-nums">{handTotal(cards)}</span>}
      </h2>
      <div className="bac-cards flex">
        {cards.length === 0
          ? [0, 1].map((slot) => (
              <span key={slot} className={`h-[100px] w-[72px] rounded-lg border-[1.5px] border-dashed border-[#f0d78c]/30 ${slot ? 'ml-1.5' : ''}`} />
            ))
          : cards.map((card, index) => (
              <div key={`${state.round}-${index}-${turned}`} className={index === 2 ? '-ml-[34px]' : index === 1 ? '-ml-[30px]' : ''}>
                <CardView
                  card={card}
                  faceDown={!turned}
                  delay={turned ? 0 : (index * 2 + (side === 'player' ? 0 : 1)) * 130}
                />
              </div>
            ))}
      </div>
    </section>
  );
}

function Result({ state }: { state: BacState }) {
  const winner = winnerOf(state.player, state.banker);
  const title = winner === 'tie' ? 'Tie' : winner === 'player' ? 'Player wins' : 'Banker wins';
  const { net } = state;
  const tone = net > 0 ? 'text-[#a7f3c3]' : net < 0 ? 'text-[#ffc2c2]' : 'text-[#f7f2e8]';
  return (
    <div className="flex animate-status items-baseline gap-x-3 rounded-2xl bg-black/45 px-5 py-1">
      <strong className="font-display text-[1.8rem] leading-tight font-bold whitespace-nowrap text-[#f0d78c]">{title}</strong>
      <span className={`text-xl font-extrabold tabular-nums ${tone}`}>
        {net > 0 ? '+' : net < 0 ? '−' : ''}
        {formatChips(Math.abs(net))}
      </span>
    </div>
  );
}
