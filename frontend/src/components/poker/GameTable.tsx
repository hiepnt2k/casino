'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, type CSSProperties } from 'react';
import { BUY_IN, handsToNextLevel, seatRole } from '@/lib/poker/gameEngine';
import { formatChips, formatMoney } from '@/lib/poker/format';
import { evaluateHand } from '@/lib/poker/handEvaluator';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { usePokerStore } from '@/stores/pokerStore';
import { useWalletStore } from '@/stores/walletStore';
import { RulesButton } from '../rules/RulesButton';
import { SoundButton } from '../SoundButton';
import { CardView } from './CardView';
import { PlayerSeat } from './PlayerSeat';
import { ActionPanel } from './ActionPanel';
import { PhoneTable } from './phone/PhoneTable';
import { PrizeLadder } from './PrizeLadder';
import { WinPopup } from './WinPopup';

type WidePoint = [number | string, number];

/** Phones held upright, and windows that narrow, get a table of their own. */
const PHONE = '(max-width: 640px) and (min-height: 501px), (max-width: 640px) and (orientation: portrait)';

/** Seat and bet spots in percent of the table area. */
// The seats beside the hero sit as far out as the corner panel allows (--near in globals.css).
const NEAR_LEFT = 'calc(50% - var(--near))';
const NEAR_RIGHT = 'calc(50% + var(--near))';
const NEAR_LEFT_BET = 'calc(50% - var(--near) * 0.72)';
const NEAR_RIGHT_BET = 'calc(50% + var(--near) * 0.72)';

const SEATS: { wide: WidePoint; wideBet: WidePoint }[] = [
  { wide: [50, 86], wideBet: [50, 69] },
  { wide: [NEAR_LEFT, 87], wideBet: [NEAR_LEFT_BET, 69] },
  { wide: [8, 54], wideBet: [21, 54] },
  { wide: [10, 23], wideBet: [23, 32] },
  { wide: [32, 9], wideBet: [35, 23] },
  { wide: [68, 9], wideBet: [65, 23] },
  { wide: [90, 23], wideBet: [77, 32] },
  { wide: [92, 54], wideBet: [79, 54] },
  { wide: [NEAR_RIGHT, 87], wideBet: [NEAR_RIGHT_BET, 69] },
];

function spot(wide: WidePoint): CSSProperties {
  return {
    '--wide-x': typeof wide[0] === 'string' ? wide[0] : `${wide[0]}%`,
    '--wide-y': `${wide[1]}%`,
  } as CSSProperties;
}

export function GameTable() {
  const phone = useMediaQuery(PHONE);
  const { game: state, deal: onDeal, restart: onRestart, act, advance } = usePokerStore();
  const balance = useWalletStore((s) => s.balance);
  const router = useRouter();
  const hero = state.players[0];
  const heroWatching = hero.isFolded || hero.chips <= 0;

  useEffect(() => {
    if (state.isHandOver || state.waitingForHuman) return;

    if (state.runout) {
      const t = window.setTimeout(() => advance(state), 1700);
      return () => window.clearTimeout(t);
    }

    const bot = state.players[state.currentPlayerIndex];
    if (!bot || bot.isHuman || bot.isFolded || bot.isAllIn) return;

    // Nobody wants to wait on a hand they already folded.
    const delay = heroWatching ? 600 : 1100 + Math.random() * 900;
    const t = window.setTimeout(() => advance(state), delay);
    return () => window.clearTimeout(t);
  }, [state, heroWatching, advance]);

  const onFold = useCallback(() => act({ type: 'fold' }), [act]);
  const onCheck = useCallback(() => act({ type: 'check' }), [act]);
  const onCall = useCallback(() => act({ type: 'call' }), [act]);
  const onRaise = useCallback((amount: number) => act({ type: 'raise', amount }), [act]);

  const started = state.handNumber > 0;
  const showdown = state.isHandOver && started;
  const winningCards = new Set(
    showdown ? state.winners.flatMap((w) => w.cards ?? []).map((card) => `${card.rank}${card.suit}`) : [],
  );
  const canDeal = state.players.filter((p) => p.chips > 0).length >= 2;
  const dealReady = state.isHandOver && canDeal;
  const heroFinish = state.finishes.find((f) => f.playerId === hero.id);
  const bustedThisHand = heroFinish !== undefined && hero.holeCards.length > 0;
  /** Out of the tournament while the others play on. */
  const watching = heroFinish !== undefined && (canDeal || !state.isHandOver);

  // The table deals itself once the human is out, with a longer pause to read the result.
  useEffect(() => {
    if (!watching || !dealReady) return;
    const t = window.setTimeout(onDeal, bustedThisHand ? 6000 : 2800);
    return () => window.clearTimeout(t);
  }, [watching, dealReady, bustedThisHand, onDeal]);

  useEffect(() => {
    if (!dealReady) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key !== ' ' && event.key !== 'Enter') return;
      // A focused button or link already answers to these keys itself.
      if (event.target instanceof Element && event.target.closest('button, a, summary, input')) return;
      event.preventDefault();
      onDeal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dealReady, onDeal]);

  const levelIn = handsToNextLevel(state);
  const champion = canDeal ? undefined : state.finishes.find((f) => f.place === 1);
  const resultLine = bustedThisHand ? heroFinish : champion;
  const offersDeal = canDeal && !watching;
  const short = !started && balance < BUY_IN;
  let dealLabel = started ? 'Next hand' : `Buy in ${formatMoney(BUY_IN)}`;
  let onTableButton = onDeal;
  if (short) {
    dealLabel = 'Back to games';
    onTableButton = () => router.push('/');
  } else if (!offersDeal) {
    dealLabel = 'New game';
    onTableButton = onRestart;
  }
  const message = short
    ? `You need ${formatMoney(BUY_IN)} to take a seat. Your balance is ${formatMoney(balance)}.`
    : state.lastAction;
  let dealSpot = started ? 'is-next' : '';
  if (watching) dealSpot = 'is-watching';
  const nit = state.players.find((player) => player.id === state.nitId)?.name;
  const heroHand =
    hero.holeCards.length === 2 && !hero.isFolded && state.communityCards.length >= 3
      ? evaluateHand([...hero.holeCards, ...state.communityCards]).name
      : undefined;

  // The layout depends on the screen, which the server cannot know.
  if (phone === null) return <div className="h-dvh bg-[#090b10]" />;

  const betting = { state, onFold, onCheck, onCall, onRaise };
  if (phone) {
    return (
      <PhoneTable
        {...betting}
        onRestart={onRestart}
        started={started}
        message={message}
        winningCards={winningCards}
        heroHand={heroHand}
        finish={showdown ? resultLine : undefined}
        tableButton={
          state.isHandOver || watching
            ? { label: dealLabel, onClick: onTableButton, quiet: watching }
            : null
        }
      />
    );
  }

  return (
    <div className="flex h-dvh max-h-dvh flex-col overflow-hidden bg-[#090b10] text-[#f6f1e7]">
      <header className="mx-auto flex w-full max-w-[1440px] shrink-0 items-center justify-between gap-3 px-4 py-2">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="grid size-10 place-items-center rounded-xl bg-[linear-gradient(160deg,#f0d78c,#b8892d)] text-xl text-[#1a1408]"
            aria-label="Back to games"
          >
            ♠
          </Link>
          <h1 className="font-display text-[1.7rem] leading-none font-bold whitespace-nowrap max-sm:sr-only">Poker Arena</h1>
        </div>
        <div className="flex items-center gap-5 text-sm max-sm:gap-3">
          <dl className="m-0 flex gap-5 max-sm:gap-3">
            <div className="max-sm:hidden">
              <Stat label="Balance" value={formatMoney(balance)} />
            </div>
            <div className="max-sm:hidden">
              <Stat label="Hand" value={started ? state.handNumber : '—'} />
            </div>
            <div className="flex items-baseline gap-2 max-sm:flex-col max-sm:items-end max-sm:gap-0">
              <Stat label="Blinds" value={`${formatChips(state.smallBlind)}/${formatChips(state.bigBlind)}`} />
              {levelIn !== null && (
                <dd className="m-0 text-xs text-[#a89b86] tabular-nums">
                  {levelIn === 1 ? 'up next hand' : `up in ${levelIn} hands`}
                </dd>
              )}
            </div>
            <div className="max-sm:hidden">
              <Stat label="Nit" value={nit ?? '—'} />
            </div>
          </dl>
          <div className="flex items-center gap-3">
            <PrizeLadder state={state} onRestart={onRestart} />
            <SoundButton game="poker" />
            <RulesButton game="poker" />
          </div>
        </div>
      </header>

      <div className="poker-body relative flex min-h-0 flex-1 flex-col">
        <main className="mx-auto min-h-0 w-full max-w-[1440px] flex-1 [container-name:stage] [container-type:size]">
          <div className="relative h-full">
            <div
              aria-hidden
              className="poker-felt absolute rounded-full border-[12px] border-[#4d3220] bg-[radial-gradient(ellipse_at_50%_45%,#178a52_0%,#0d6a3e_50%,#07452a_100%)] shadow-[inset_0_0_0_2px_rgba(228,195,106,0.4),inset_0_0_60px_rgba(0,0,0,0.35),0_18px_40px_rgba(0,0,0,0.4)] after:absolute after:inset-3 after:rounded-full after:border after:border-[#f0d78c]/15"
            />

            {!showdown && (
              <div className="poker-pot absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/40 px-4 py-1 whitespace-nowrap">
                <span className="mr-2 text-sm font-semibold text-[#cbbf9f]">Pot</span>
                <strong key={state.pot} className="inline-block animate-pot text-lg text-[#f0d78c] tabular-nums">
                  {formatChips(state.pot)}
                </strong>
              </div>
            )}

            <div className="poker-board absolute left-1/2 flex -translate-x-1/2 -translate-y-1/2 gap-1.5 sm:gap-2">
              {[0, 1, 2, 3, 4].map((i) => {
                const card = state.communityCards[i];
                const id = card && `${card.rank}${card.suit}`;
                const wins = id !== undefined && winningCards.has(id);
                const dim = winningCards.size > 0 && !wins;
                return (
                  <div
                    key={id ?? `slot-${i}`}
                    className={`rounded-lg transition duration-300 ${wins ? '-translate-y-1.5 ring-[3px] ring-[#f0d78c]' : ''} ${dim ? 'brightness-[0.55]' : ''}`}
                  >
                    <CardView card={card ?? null} delay={i < 3 ? i * 110 : 0} />
                  </div>
                );
              })}
            </div>

            {!showdown && (
              <p
                className="poker-message absolute left-1/2 m-0 line-clamp-3 -translate-x-1/2 text-center font-semibold text-[#e7dcc8]"
                role="status"
                aria-live="polite"
              >
                {message}
              </p>
            )}

            {showdown && (
              <div className="poker-result absolute left-1/2 z-[4] -translate-x-1/2">
                <WinPopup winners={state.winners} players={state.players} finish={resultLine} />
              </div>
            )}

            {(state.isHandOver || watching) && (
              <button
                type="button"
                className={`poker-start ${dealSpot} absolute z-[4] min-h-12 cursor-pointer rounded-xl px-5 font-extrabold whitespace-nowrap ${watching ? 'border border-[#e4c36a]/60 bg-[#12151b] text-[#f0d78c]' : 'bg-[linear-gradient(180deg,#f0d78c,#c9a227)] text-[#1a1408]'} shadow-[0_8px_20px_rgba(0,0,0,0.35)] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f0d78c]`}
                aria-keyshortcuts={offersDeal && !short ? 'Space Enter' : undefined}
                onClick={onTableButton}
              >
                {dealLabel}
              </button>
            )}

            {state.players.map((player, i) => {
              const seat = SEATS[i];
              if (!seat) return null;
              const winner = showdown ? state.winners.find((w) => w.playerId === player.id) : undefined;
              const revealed = (state.isHandOver || state.runout) && !player.isFolded && started;
              const lastAction = state.isHandOver
                ? undefined
                : state.history.findLast((a) => a.playerId === player.id && a.street === state.street);
              return (
                <div key={player.id} className="contents">
                  <div
                    className={`poker-spot ${player.isHuman ? 'is-hero z-[3]' : 'z-[2]'}`}
                    style={spot(seat.wide)}
                  >
                    <PlayerSeat
                      player={player}
                      place={state.finishes.find((f) => f.playerId === player.id)?.place}
                      role={seatRole(state, i)}
                      isActive={!state.isHandOver && !state.runout && state.currentPlayerIndex === i}
                      showCards={player.isHuman || revealed}
                      isWinner={winner !== undefined}
                      winAmount={winner?.amount ?? 0}
                      isNit={state.nitId === player.id}
                      lastAction={lastAction?.kind ?? null}
                      handName={player.isHuman && !showdown ? heroHand : undefined}
                    />
                  </div>
                  {player.betThisStreet > 0 && !state.isHandOver && (
                    <div className={`poker-spot z-[1] ${player.isHuman ? 'is-hero-bet' : ''}`} style={spot(seat.wideBet)}>
                      <BetChips key={player.betThisStreet} amount={player.betThisStreet} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </main>

        <ActionPanel {...betting} hidden={state.isHandOver || watching} />
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <dt className="text-[#a89b86]">{label}</dt>
      <dd className="m-0 font-bold tabular-nums">{value}</dd>
    </div>
  );
}

function BetChips({ amount }: { amount: number }) {
  return (
    <div className="poker-bet flex animate-status items-center gap-1.5 rounded-full bg-black/45 py-0.5 pr-2.5 pl-0.5 text-[0.8rem] font-bold text-[#f7f2e8] tabular-nums">
      <span
        aria-hidden
        className="grid size-5 place-items-center rounded-full"
        style={{ background: 'repeating-conic-gradient(from -11deg, #f4efe3 0 22deg, #b3262e 0 60deg)' }}
      >
        <span className="size-3 rounded-full bg-[#b3262e]" />
      </span>
      {formatChips(amount)}
    </div>
  );
}
