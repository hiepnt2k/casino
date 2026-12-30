'use client';

import { useEffect, useState } from 'react';
import { formatChips, formatMoney } from '@/lib/poker/format';
import type { SlotsState } from '@/lib/slots/engine';
import { Reels } from './Reels';

/** Wins of at least this many bets get the banner. */
const BIG_WIN_BETS = 10;
const COUNT_MS = 900;

interface Props {
  game: SlotsState;
  bet: number;
  inFreeSpins: boolean;
  still: boolean;
  onPull: () => void;
}

/** The machine itself: lit sign, bulbs, reels, number panel and handle. */
export function Cabinet({ game, bet, inFreeSpins, still, onPull }: Props) {
  const { spinning, payout, bankroll } = game;
  const mood = `${inFreeSpins ? 'is-free' : ''} ${spinning ? 'is-spinning' : ''} ${payout > 0 ? 'is-winning' : ''}`;

  return (
    <div className={`slots-machine relative flex flex-col items-center ${mood}`}>
      <div aria-hidden className="slots-sign grid place-items-center">
        <span className="font-display leading-none font-bold whitespace-nowrap">
          {inFreeSpins ? 'Free Spins' : 'Lucky Sevens'}
        </span>
      </div>

      <div className="slots-cabinet relative">
        <div aria-hidden className="slots-bulbs" />
        <div className="slots-rim relative">
          <Reels game={game} />
          {payout >= game.bet * BIG_WIN_BETS && (
            <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
              <p
                key={game.round}
                className="slots-big-win m-0 rounded-2xl border-2 border-[#ffe48a] bg-[radial-gradient(ellipse,#b3122f,#3d0410)] px-6 py-2 text-center font-display text-[clamp(2rem,7cqw,4.5rem)] leading-none font-bold whitespace-nowrap text-[#ffe9a3] shadow-[0_0_60px_rgba(255,190,60,0.8)]"
              >
                Big Win
              </p>
            </div>
          )}
        </div>
        <dl className="slots-panel relative m-0 grid grid-cols-3 gap-2">
          <Led label="Balance" value={formatMoney(bankroll)} />
          <Led label="Bet" value={bet} />
          <Led label="Win" value={<CountUp key={game.round} to={payout} still={still} />} />
        </dl>

        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          onClick={onPull}
          className="slots-lever absolute bottom-[26%] left-full h-[190px] w-14 cursor-pointer"
        >
          <span className="absolute bottom-0 left-0 h-20 w-7 rounded-r-xl bg-[linear-gradient(90deg,#8a5a0c,#ffe48a_45%,#a56f10)] shadow-[0_8px_18px_rgba(0,0,0,0.5)]" />
          <span className="slots-arm absolute bottom-9 left-5 w-3 rounded-full" />
          <span className="slots-knob absolute top-0 left-1.5 size-10 rounded-full" />
        </button>
      </div>
    </div>
  );
}

function Led({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="slots-led flex min-w-0 flex-col items-center justify-center [@media(max-height:500px)]:flex-row [@media(max-height:500px)]:gap-2">
      <dt className="leading-tight font-bold text-[#e4c36a]">{label}</dt>
      <dd className="m-0 leading-none font-extrabold tabular-nums">{typeof value === 'number' ? formatChips(value) : value}</dd>
    </div>
  );
}

/** Rolls up from zero, like coins being counted in. */
function CountUp({ to, still }: { to: number; still: boolean }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (to === 0 || still) return;
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const progress = Math.min(1, Math.max(0, (now - start) / COUNT_MS));
      setShown(Math.round(to * progress));
      if (progress < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [to, still]);
  return <>{formatChips(still ? to : Math.min(shown, to))}</>;
}
