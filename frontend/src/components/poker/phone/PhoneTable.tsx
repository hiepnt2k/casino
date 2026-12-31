'use client';

import Link from 'next/link';
import { formatChips } from '@/lib/poker/format';
import { handsToNextLevel, seatRole } from '@/lib/poker/gameEngine';
import type { Finish } from '@/lib/poker/types';
import { PrizeLadder } from '../PrizeLadder';
import type { BettingProps } from '../useBetting';
import { RulesButton } from '../../rules/RulesButton';
import { SoundButton } from '../../SoundButton';
import { PhoneActions } from './PhoneActions';
import { PhoneCard } from './PhoneCard';
import { PhoneHero, PhoneSeat } from './PhoneSeat';

type Point = [x: number, y: number];

/** Opponents clockwise from the human, in percent of the table. The board has row 58 to itself. */
const SEATS: { at: Point; bet: Point }[] = [
  { at: [13, 73.8], bet: [35.5, 67.5] },
  { at: [13, 44], bet: [35.5, 40] },
  { at: [13, 24.8], bet: [35.5, 28] },
  { at: [31, 8.8], bet: [36, 19.5] },
  { at: [69, 8.8], bet: [64, 19.5] },
  { at: [87, 24.8], bet: [64.5, 28] },
  { at: [87, 44], bet: [64.5, 40] },
  { at: [87, 73.8], bet: [64.5, 67.5] },
];
const HERO_BET: Point = [50, 73];

const at = ([x, y]: Point) => ({ left: `${x}%`, top: `${y}%` });

interface Props extends BettingProps {
  onRestart: () => void;
  message: string;
  started: boolean;
  winningCards: Set<string>;
  heroHand?: string;
  finish?: Finish;
  tableButton: { label: string; onClick: () => void; quiet: boolean } | null;
}

/** The table drawn for a phone held upright: avatars on the rail, big cards, buttons under the thumb. */
export function PhoneTable({ onRestart, message, started, winningCards, heroHand, finish, tableButton, ...betting }: Props) {
  const { state } = betting;
  const [hero, ...opponents] = state.players;
  const showdown = state.isHandOver && started;
  const levelIn = handsToNextLevel(state);
  const placeOf = (id: number) => state.finishes.find((f) => f.playerId === id)?.place;
  const wonBy = (id: number) => (showdown ? state.winners.find((w) => w.playerId === id)?.amount : undefined);
  const isActive = (index: number) => !state.isHandOver && !state.runout && state.currentPlayerIndex === index;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[radial-gradient(ellipse_at_50%_35%,#1a1d24,#090b10_70%)] text-[#f6f1e7]">
      <header className="flex shrink-0 items-center justify-between gap-2 px-3 py-1.5 text-sm">
        <Link
          href="/"
          className="grid size-9 place-items-center rounded-xl bg-[linear-gradient(160deg,#f0d78c,#b8892d)] text-lg text-[#1a1408]"
          aria-label="Back to games"
        >
          ♠
        </Link>
        <h1 className="sr-only">Poker Arena</h1>
        <p className="m-0 text-center leading-tight">
          <span className="text-[#a89b86]">Blinds</span>{' '}
          <strong className="tabular-nums">
            {formatChips(state.smallBlind)}/{formatChips(state.bigBlind)}
          </strong>
          {levelIn !== null && (
            <span className="block text-xs text-[#a89b86] tabular-nums">
              {levelIn === 1 ? 'up next hand' : `up in ${levelIn} hands`}
            </span>
          )}
        </p>
        <div className="flex items-center gap-2">
          <PrizeLadder state={state} onRestart={onRestart} />
          <SoundButton game="poker" />
          <RulesButton game="poker" />
        </div>
      </header>

      <main className="phone-stage relative min-h-0 flex-1">
        <div className="phone-table absolute inset-0">
          <div
            aria-hidden
            className="absolute inset-x-[4%] top-[5%] bottom-[5%] rounded-[999px] border-[7px] border-[#4d3220] bg-[radial-gradient(ellipse_at_50%_50%,#178a52_0%,#0d6a3e_55%,#07452a_100%)] shadow-[inset_0_0_0_2px_rgba(228,195,106,0.4),inset_0_0_40px_rgba(0,0,0,0.4),0_14px_30px_rgba(0,0,0,0.5)]"
          />

          {state.pot > 0 && !showdown && (
            <p className="phone-spot phone-pot m-0 rounded-full bg-black/40 px-[0.9em] py-[0.15em] whitespace-nowrap" style={at([50, 47.5])}>
              <span className="mr-[0.4em] text-[0.85em] font-semibold text-[#cbbf9f]">Pot</span>
              <strong key={state.pot} className="inline-block animate-pot text-[1.15em] text-[#f0d78c] tabular-nums">
                {formatChips(state.pot)}
              </strong>
            </p>
          )}

          <div className="phone-spot phone-board flex gap-1" style={at([50, 58])}>
            {[0, 1, 2, 3, 4].map((i) => {
              const card = state.communityCards[i];
              const id = card && `${card.rank}${card.suit}`;
              const wins = id !== undefined && winningCards.has(id);
              return (
                <div
                  key={id ?? `slot-${i}`}
                  className={`rounded-[0.35rem] transition duration-300 ${wins ? 'ring-2 ring-[#f0d78c]' : winningCards.size > 0 ? 'brightness-[0.55]' : ''}`}
                >
                  <PhoneCard card={card} delay={i < 3 ? i * 110 : 0} />
                </div>
              );
            })}
          </div>

          {opponents.map((player, i) => {
            const seat = SEATS[i];
            if (!seat) return null;
            const index = i + 1;
            return (
              <div key={player.id} className="phone-spot z-[2]" style={at(seat.at)}>
                <PhoneSeat
                  player={player}
                  place={placeOf(player.id)}
                  role={seatRole(state, index)}
                  isActive={isActive(index)}
                  showCards={(state.isHandOver || state.runout) && started}
                  won={wonBy(player.id)}
                  isNit={state.nitId === player.id}
                  lastAction={
                    state.isHandOver
                      ? null
                      : (state.history.findLast((a) => a.playerId === player.id && a.street === state.street)?.kind ?? null)
                  }
                  side={seat.at[0] < 50 ? 'left' : 'right'}
                />
              </div>
            );
          })}

          <div className="absolute bottom-0 left-1/2 z-[3] -translate-x-1/2">
            <PhoneHero
              player={hero}
              place={placeOf(hero.id)}
              role={seatRole(state, 0)}
              isActive={isActive(0)}
              won={wonBy(hero.id)}
              isNit={state.nitId === hero.id}
              handName={showdown ? undefined : heroHand}
            />
          </div>

          {!state.isHandOver &&
            state.players.map((player, i) =>
              player.betThisStreet > 0 ? (
                <div key={player.id} className="phone-spot z-[1]" style={at(i === 0 ? HERO_BET : (SEATS[i - 1]?.bet ?? HERO_BET))}>
                  <PhoneBet key={player.betThisStreet} amount={player.betThisStreet} />
                </div>
              ) : null,
            )}
        </div>
      </main>

      <PhoneActions {...betting} message={message} finish={finish} tableButton={tableButton} />
    </div>
  );
}

function PhoneBet({ amount }: { amount: number }) {
  return (
    <span className="phone-bet flex animate-status items-center gap-[0.3em] rounded-full bg-black/45 pr-[0.5em] text-[0.85em] font-bold tabular-nums">
      <span
        aria-hidden
        className="size-[1.35em] rounded-full"
        style={{
          background:
            'radial-gradient(circle, #b3262e 0 45%, transparent 46%), repeating-conic-gradient(from -11deg, #f4efe3 0 22deg, #b3262e 0 60deg)',
        }}
      />
      {formatChips(amount)}
    </span>
  );
}
