'use client';

import { useState } from 'react';
import { formatChips, formatMoney, formatPlace } from '@/lib/poker/format';
import type { Finish } from '@/lib/poker/types';
import { useBetting, type BettingProps } from '../useBetting';

interface Props extends BettingProps {
  message: string;
  /** Set while the table waits for a deal, or once the human can only watch. */
  tableButton: { label: string; onClick: () => void; quiet: boolean } | null;
  finish?: Finish;
}

const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f0d78c]';
const button = `min-h-[52px] min-w-0 cursor-pointer rounded-2xl px-2 text-[0.95rem] leading-tight font-extrabold tabular-nums active:brightness-90 ${focus}`;
const GOLD = 'bg-[linear-gradient(180deg,#f0d78c,#c9a227)] text-[#1a1408]';
const BLUE = 'bg-[linear-gradient(180deg,#3c516e,#24344c)] text-[#f4f7fb]';
const RED = 'bg-[linear-gradient(180deg,#9a3d3d,#6e2424)] text-white';

/** A fixed-height bar under the thumb. Sizing a bet swaps the bar's content, never covers the cards. */
export function PhoneActions({ message, tableButton, finish, ...betting }: Props) {
  const { state } = betting;
  const bet = useBetting(betting);
  const [sizingFor, setSizingFor] = useState<string | null>(null);
  const sizing = bet.canRaise && sizingFor === bet.decision;
  const hasSizes = bet.sliderMax > bet.sliderMin;

  if (sizing) {
    return (
      <section aria-label="Bet size" className="phone-bar justify-between">
        <div className="flex gap-1">
          {bet.presets.map(({ label, amount }) => (
            <button
              key={label}
              type="button"
              aria-pressed={amount === bet.sized}
              onClick={() => bet.pickSize(amount)}
              className={`min-h-9 min-w-0 flex-1 cursor-pointer rounded-full border text-[0.78rem] font-bold whitespace-nowrap ${focus} ${amount === bet.sized ? 'border-[#e4c36a] bg-[#e4c36a]/20 text-[#f0d78c]' : 'border-[#e4c36a]/30 text-[#e7dcc8]'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <input
          aria-label="Bet size"
          aria-valuetext={formatChips(bet.raiseTotal)}
          className="h-7 w-full cursor-pointer accent-[#e4c36a]"
          type="range"
          min={bet.sliderMin}
          max={bet.sliderMax}
          step={1}
          value={bet.sized}
          onChange={(event) => bet.slideTo(Number(event.target.value))}
        />
        <div className="flex gap-2">
          <button type="button" className={`${button} flex-1 border border-white/20 text-[#e7dcc8]`} onClick={() => setSizingFor(null)}>
            Back
          </button>
          <button type="button" className={`${button} ${GOLD} flex-[2.2]`} onClick={bet.raise}>
            {bet.raiseLabel}
          </button>
        </div>
      </section>
    );
  }

  if (bet.showActions) {
    const opensSizes = hasSizes && !bet.armed;
    return (
      <section aria-label="Your actions" className="phone-bar justify-between">
        <Message text={message} />
        <div className="flex gap-2">
          <button type="button" className={`${button} ${RED} flex-1`} onClick={betting.onFold}>
            Fold
          </button>
          <button type="button" className={`${button} ${BLUE} flex-[1.3]`} onClick={bet.passive}>
            {bet.passiveLabel}
          </button>
          {bet.canRaise && (
            <button
              type="button"
              className={`${button} ${GOLD} flex-[1.3]`}
              onClick={opensSizes ? () => setSizingFor(bet.decision) : bet.raise}
            >
              {opensSizes ? (state.currentBet === 0 ? 'Bet' : 'Raise') : bet.raiseLabel}
            </button>
          )}
        </div>
      </section>
    );
  }

  const [first] = state.isHandOver ? state.winners : [];
  const nameOf = (id: number) => state.players.find((p) => p.id === id)?.name;
  return (
    <section aria-label="Table" className="phone-bar justify-between">
      {first ? (
        <div className="min-h-0 flex-1 text-center" role="status" aria-live="polite">
          <h2 className="m-0 font-display text-[1.45rem] leading-tight font-bold text-[#f0d78c]">
            {first.handName ?? 'Everyone folded'}
          </h2>
          <p className="m-0 truncate text-sm font-bold">
            {finish ? (
              <span className="text-[#f0d78c]">
                {state.players.find((p) => p.id === finish.playerId)?.isHuman
                  ? `You finished ${formatPlace(finish.place)}`
                  : `${nameOf(finish.playerId)} wins`}
                : {formatMoney(finish.prize)}
              </span>
            ) : (
              state.winners.map((winner, i) => (
                <span key={winner.playerId}>
                  {i > 0 && ' · '}
                  {nameOf(winner.playerId)} <span className="text-[#86efac] tabular-nums">+{formatChips(winner.amount)}</span>
                </span>
              ))
            )}
          </p>
        </div>
      ) : (
        <Message text={message} />
      )}
      {tableButton && (
        <button
          type="button"
          className={`${button} w-full ${tableButton.quiet ? 'border border-[#e4c36a]/60 text-[#f0d78c]' : GOLD}`}
          onClick={tableButton.onClick}
        >
          {tableButton.label}
        </button>
      )}
    </section>
  );
}

function Message({ text }: { text: string }) {
  return (
    <p
      className="m-0 line-clamp-3 flex flex-1 items-center justify-center text-center text-[0.88rem] leading-snug font-semibold text-balance text-[#e7dcc8]"
      role="status"
      aria-live="polite"
    >
      {text}
    </p>
  );
}
