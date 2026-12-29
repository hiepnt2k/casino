'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  MIN_BET,
  STARTING_BANKROLL,
  act,
  availableActions,
  createBjState,
  dealHand,
  dealerStep,
  decideInsurance,
  nextBet,
  type BjAction,
  type BjState,
} from '@/lib/blackjack/engine';
import { CHIP_VALUES, Chip, ChipStack, formatChips } from './Chip';
import { DealerHand, PlayerHand } from './HandView';

const GOLD = 'bg-[linear-gradient(180deg,#f0d78c,#c9a227)] text-[#1a1408]';
const BLUE = 'bg-[linear-gradient(180deg,#3c516e,#24344c)] text-[#f4f7fb]';
const RED = 'bg-[linear-gradient(180deg,#9a3d3d,#6e2424)] text-white';
const PLAIN = 'border border-[#e4c36a]/35 text-[#e7dcc8] enabled:hover:border-[#e4c36a]';

const ACTIONS: { id: BjAction; label: string; hotkey: string; tone: string }[] = [
  { id: 'hit', label: 'Hit', hotkey: 'H', tone: GOLD },
  { id: 'stand', label: 'Stand', hotkey: 'S', tone: RED },
  { id: 'double', label: 'Double', hotkey: 'D', tone: BLUE },
  { id: 'split', label: 'Split', hotkey: 'P', tone: BLUE },
  { id: 'surrender', label: 'Surrender', hotkey: 'R', tone: PLAIN },
];

export function BlackjackTable() {
  const [state, setState] = useState<BjState>(() => createBjState());
  const [wager, setWager] = useState(50);

  const allowed = availableActions(state);
  const settled = state.phase === 'settled';
  const betting = state.phase === 'betting';
  const broke = (betting || settled) && state.bankroll < MIN_BET;
  const maxBet = Math.floor(state.bankroll);
  const bet = Math.min(wager, maxBet);

  useEffect(() => {
    if (state.phase !== 'dealer') return;
    // Give the last dealt cards time to land before the hole card turns.
    const wait = state.dealerHoleHidden ? 1000 : 750;
    const t = window.setTimeout(() => setState(dealerStep), wait);
    return () => window.clearTimeout(t);
  }, [state]);

  const play = useCallback((action: BjAction) => setState((current) => act(current, action)), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const match = ACTIONS.find((item) => item.hotkey === event.key.toUpperCase());
      if (match) play(match.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [play]);

  const deal = () => setState((current) => dealHand(nextBet(current), bet));
  const rebuy = () => {
    setState(createBjState());
    setWager(50);
  };

  return (
    <div className="flex h-dvh max-h-dvh flex-col overflow-hidden bg-[#090b10] text-[#f6f1e7]">
      <header className="mx-auto flex w-full max-w-[1120px] shrink-0 items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            aria-label="Back to games"
            className="grid size-10 place-items-center rounded-xl bg-[linear-gradient(160deg,#f0d78c,#b8892d)] text-sm font-extrabold text-[#1a1408]"
          >
            21
          </Link>
          <h1 className="font-display text-[1.7rem] leading-none font-bold">Blackjack</h1>
        </div>
        <dl className="m-0 flex items-baseline gap-2">
          <dt className="text-sm text-[#a89b86]">Bankroll</dt>
          <dd className="m-0 text-xl font-extrabold text-[#f0d78c] tabular-nums">{formatChips(state.bankroll)}</dd>
        </dl>
      </header>

      <main className="mx-auto min-h-0 w-full max-w-[1120px] flex-1 px-2 sm:px-4">
        <div className="bj-felt relative h-full rounded-[28px_28px_50%_50%/28px_28px_18%_18%] border-[10px] border-[#4d3220] bg-[radial-gradient(ellipse_at_50%_30%,#178a52_0%,#0d6a3e_45%,#07452a_100%)] shadow-[inset_0_0_0_2px_rgba(228,195,106,0.4),inset_0_0_60px_rgba(0,0,0,0.35)] max-sm:rounded-[24px] max-sm:border-[6px]">
          <div className="bj-layout flex h-full flex-col items-center justify-between px-2 pt-3 pb-4">
            <div className="flex min-h-0 flex-1 items-center">
              {state.dealer.length > 0 ? (
                <DealerHand cards={state.dealer} hideHole={state.dealerHoleHidden} round={state.round} />
              ) : (
                <EmptyCards />
              )}
            </div>

            <div className="bj-center grid w-full shrink-0 place-items-center">
              {settled ? <Result state={state} /> : <TableRules />}
            </div>

            <div className="flex min-h-0 flex-1 items-center justify-center gap-2 sm:gap-8">
              {state.hands.length > 0 ? (
                state.hands.map((hand, index) => {
                  const playing = state.phase === 'player';
                  return (
                    <PlayerHand
                      key={index}
                      hand={hand}
                      index={index}
                      count={state.hands.length}
                      active={playing && index === state.active}
                      waiting={playing && index !== state.active}
                      round={state.round}
                    />
                  );
                })
              ) : (
                <BetSpot amount={broke ? 0 : bet} />
              )}
            </div>
          </div>
        </div>
      </main>

      <section
        aria-label="Controls"
        className="mx-auto flex min-h-[138px] max-sm:min-h-[158px] w-full max-w-[760px] shrink-0 flex-col items-center justify-center gap-2.5 px-3 pt-2 pb-3"
      >
        <p className="m-0 text-center text-[0.95rem] font-semibold text-[#e7dcc8]" role="status" aria-live="polite">
          {broke ? 'You are out of chips.' : state.message}
        </p>

        {broke && (
          <button type="button" className={`${button} ${GOLD}`} onClick={rebuy}>
            Start again with {formatChips(STARTING_BANKROLL)}
          </button>
        )}

        {betting && !broke && (
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <div className="flex gap-2">
              {CHIP_VALUES.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-label={`Add ${value} to bet`}
                  disabled={bet + value > maxBet}
                  onClick={() => setWager(bet + value)}
                  className={`cursor-pointer rounded-full transition-transform enabled:hover:-translate-y-1 enabled:active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-35 ${focus}`}
                >
                  <Chip value={value} size={52} />
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button type="button" className={`${button} ${PLAIN}`} disabled={bet === 0} onClick={() => setWager(0)}>
                Clear
              </button>
              <button type="button" className={`${button} ${PLAIN}`} disabled={bet === maxBet} onClick={() => setWager(maxBet)}>
                Max
              </button>
              <button type="button" className={`${button} ${GOLD} min-w-[104px]`} disabled={bet < MIN_BET} onClick={deal}>
                {bet < MIN_BET ? `Min ${MIN_BET}` : `Deal ${formatChips(bet)}`}
              </button>
            </div>
          </div>
        )}

        {state.phase === 'insurance' && (
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" className={`${button} ${BLUE}`} onClick={() => setState((s) => decideInsurance(s, true))}>
              Insure for {formatChips(state.hands[0].bet / 2)}
            </button>
            <button type="button" className={`${button} ${GOLD}`} onClick={() => setState((s) => decideInsurance(s, false))}>
              No insurance
            </button>
          </div>
        )}

        {state.phase === 'player' && (
          <div className="flex flex-wrap justify-center gap-2">
            {ACTIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-keyshortcuts={item.hotkey}
                disabled={!allowed.includes(item.id)}
                className={`${button} ${item.tone}`}
                onClick={() => play(item.id)}
              >
                {item.label}
                <kbd className="ml-2 hidden font-sans text-xs font-semibold opacity-60 md:inline">{item.hotkey}</kbd>
              </button>
            ))}
          </div>
        )}

        {settled && !broke && (
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" className={`${button} ${PLAIN}`} onClick={() => setState(nextBet)}>
              Change bet
            </button>
            {bet >= MIN_BET && (
              <button type="button" className={`${button} ${GOLD}`} onClick={deal}>
                Deal again for {formatChips(bet)}
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f0d78c]';
const button = `min-h-11 cursor-pointer rounded-xl px-5 text-[0.95rem] font-extrabold transition enabled:hover:brightness-110 enabled:active:translate-y-px disabled:cursor-not-allowed disabled:opacity-30 ${focus}`;

/** House rules printed on the felt, curved like a real table. */
function TableRules() {
  return (
    <svg viewBox="100 24 400 92" className="w-[min(460px,100%)] fill-[#f0d78c]" role="img" aria-label="Blackjack pays 3 to 2. Dealer stands on all 17s. Insurance pays 2 to 1.">
      <defs>
        <path id="bj-arc-top" d="M20 22 Q300 92 580 22" />
        <path id="bj-arc-bottom" d="M20 54 Q300 124 580 54" />
      </defs>
      <text className="font-display text-[34px] font-bold" textAnchor="middle">
        <textPath href="#bj-arc-top" startOffset="50%">
          Blackjack pays 3 to 2
        </textPath>
      </text>
      <text className="text-[17px] font-semibold opacity-75" textAnchor="middle">
        <textPath href="#bj-arc-bottom" startOffset="50%">
          Dealer stands on all 17s · Insurance pays 2 to 1
        </textPath>
      </text>
    </svg>
  );
}

function Result({ state }: { state: BjState }) {
  const { net } = state;
  const single = state.hands.length === 1 ? state.hands[0].outcome : null;
  let title = net > 0 ? 'You win' : net < 0 ? 'Dealer wins' : 'Push';
  if (single === 'blackjack') title = 'Blackjack';
  if (single === 'surrender') title = 'Surrendered';
  const tone = net > 0 ? 'text-[#a7f3c3]' : net < 0 ? 'text-[#ffc2c2]' : 'text-[#f7f2e8]';
  return (
    <div className="flex animate-status flex-wrap items-baseline justify-center gap-x-4 rounded-2xl bg-black/45 px-6 py-2">
      <h2 className="m-0 font-display text-4xl leading-tight font-bold text-[#f0d78c]">{title}</h2>
      <p className={`m-0 text-2xl font-extrabold tabular-nums ${tone}`}>
        {net > 0 ? '+' : net < 0 ? '−' : ''}
        {formatChips(Math.abs(net))}
      </p>
    </div>
  );
}

function EmptyCards() {
  return (
    <div className="bj-cards flex gap-2" data-hands={1} aria-hidden>
      {[0, 1].map((slot) => (
        <span key={slot} className="h-[100px] w-[72px] rounded-lg border-[1.5px] border-dashed border-[#f0d78c]/30" />
      ))}
    </div>
  );
}

function BetSpot({ amount }: { amount: number }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="grid size-[104px] place-items-center rounded-full border-2 border-[#f0d78c]/55 bg-black/15">
        {amount > 0 ? <ChipStack amount={amount} size={52} /> : <span className="text-sm font-semibold text-[#f0d78c]/80">Bet</span>}
      </div>
      <strong className="text-lg text-[#f0d78c] tabular-nums">{formatChips(amount)}</strong>
    </div>
  );
}
