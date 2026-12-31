'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useHydrated } from '@/hooks/useHydrated';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import type { CrapsBet } from '@/lib/craps/bets';
import { MIN_BET, isLocked, refusal, stakeFor, totalBet, type CrapsRoll, type CrapsState } from '@/lib/craps/engine';
import { formatMoney } from '@/lib/poker/format';
import { useCrapsStore } from '@/stores/crapsStore';
import { useWalletStore } from '@/stores/walletStore';
import { CHIP_VALUES, Chip, formatChips } from '../blackjack/Chip';
import { OutOfMoney } from '../OutOfMoney';
import { RulesButton } from '../rules/RulesButton';
import { SoundButton } from '../SoundButton';
import { GOLD, PLAIN, button, focus } from '../tableButtons';
import { CrapsBoard } from './CrapsBoard';
import { Dice, DiceIcons } from './Dice';
import { THROW_MS } from './diceScene';
import { LABELS } from './labels';

/** The throw lasts THROW_MS; the rest is a moment to read the dice. */
const ROLL_MS = THROW_MS + 450;

export function CrapsTable() {
  const hydrated = useHydrated();
  const { game, chip, placed, chooseChip, place, undo, clear, repeat, roll, land } = useCrapsStore();
  const balance = useWalletStore((s) => s.balance);
  /** Answer to the last tap on the table. */
  const [notice, setNotice] = useState<string | null>(null);
  // Room for the dice next to the table, or above it. Otherwise they roll over it.
  const beside = useMediaQuery('(min-width: 960px) and (min-height: 520px)');
  const above = useMediaQuery('(max-width: 959px) and (min-height: 780px)');
  // Phones held sideways: the controls move beside the table, which needs all the height.
  const sideways = useMediaQuery('(orientation: landscape) and (max-height: 480px)');

  const { rolling, point } = game;
  const total = totalBet(game.bets);
  const broke = !rolling && total === 0 && balance < MIN_BET;
  const canClear = (Object.keys(game.bets) as CrapsBet[]).some((id) => !isLocked(point, id));
  const again = totalBet(game.repeat);
  const canRepeat = total === 0 && point === null && again > 0 && again <= balance;

  useEffect(() => {
    if (!rolling) return;
    const t = window.setTimeout(land, ROLL_MS);
    return () => window.clearTimeout(t);
  }, [rolling, game.round, land]);

  // The saved game is only known in the browser.
  if (!hydrated) return <div className="h-dvh bg-[#090b10]" />;

  const bet = (id: CrapsBet) => {
    if (rolling || broke) return;
    const { name, pays } = LABELS[id];
    const no = refusal(game, id);
    const stake = stakeFor(game, id, chip);
    if (no) setNotice(no);
    else if (stake > balance) setNotice('That is more than your balance.');
    else {
      place(id);
      setNotice(`${name}: ${formatChips((game.bets[id] ?? 0) + stake)}. Pays ${pays}.`);
    }
  };
  const act = (action: () => void) => () => {
    setNotice(null);
    action();
  };

  let message: string | null = notice;
  if (broke) message = 'You are out of money.';
  else if (rolling) message = 'Dice are out.';
  else if (!notice && game.history.length === 0) {
    message = total > 0 ? 'Press Roll to throw the dice.' : 'Pick a chip and tap Pass Line to start.';
  }

  // Next to or above the table the dice may use the padding of the felt, so no shadow is cut off.
  let room = 'inset-0';
  if (beside) room = '-inset-y-3 -right-3 left-0';
  else if (above) room = '-inset-x-3 -top-3 bottom-0';
  const dice = <Dice dice={game.dice ?? [4, 3]} rolling={rolling} round={game.round} className={room} />;

  return (
    <div className="flex h-dvh max-h-dvh flex-col overflow-hidden bg-[#090b10] text-[#f6f1e7]">
      <header className="mx-auto flex w-full max-w-[1240px] shrink-0 items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/"
            aria-label="Back to games"
            className="grid size-10 place-items-center rounded-xl bg-[linear-gradient(160deg,#f0d78c,#b8892d)]"
          >
            <svg viewBox="0 0 30 30" className="size-7 fill-[#1a1408]" aria-hidden>
              {[[8, 8], [22, 8], [15, 15], [8, 22], [22, 22]].map(([x, y]) => (
                <circle key={`${x},${y}`} cx={x} cy={y} r="3" />
              ))}
            </svg>
          </Link>
          <h1 className="min-w-0 truncate pb-0.5 font-display text-[1.7rem] leading-none font-bold max-[380px]:sr-only">Craps</h1>
        </div>
        <div className="flex items-center gap-3">
          <dl className="m-0 flex items-baseline gap-2">
            <dt className="text-sm text-[#a89b86] max-[400px]:sr-only">Balance</dt>
            <dd className="m-0 text-xl font-extrabold text-[#f0d78c] tabular-nums">{formatMoney(balance)}</dd>
          </dl>
          <SoundButton game="craps" />
          <RulesButton game="craps" />
        </div>
      </header>

      <History rolls={game.history} />

      <div className={`flex min-h-0 flex-1 ${sideways ? 'pb-2' : 'flex-col'}`}>
        <main className="mx-auto min-h-0 w-full max-w-[1240px] min-w-0 flex-1 px-2 sm:px-4">
          <div
            className={`relative flex h-full overflow-hidden rounded-[28px] border-[10px] border-[#4d3220] bg-[radial-gradient(ellipse_at_50%_30%,#178a52_0%,#0d6a3e_45%,#07452a_100%)] p-3 shadow-[inset_0_0_0_2px_rgba(228,195,106,0.4),inset_0_0_60px_rgba(0,0,0,0.35)] max-sm:rounded-[20px] max-sm:border-[5px] max-sm:p-2 ${beside ? 'items-center gap-5' : 'flex-col'}`}
          >
            {(beside || above) && (
              <div className={`relative shrink-0 ${beside ? 'order-2 h-full w-[27%]' : 'min-h-[132px] flex-1'}`}>
                {dice}
                {beside && <Puck state={game} />}
              </div>
            )}
            <div className={`mx-auto min-h-0 w-full min-w-0 ${beside ? 'h-full max-h-[560px] flex-1' : 'max-h-[600px] flex-[5]'}`}>
              <CrapsBoard state={game} onBet={bet} />
            </div>
            {!beside && !above && (
              <div className={`absolute inset-0 z-10 bg-black/55 transition-opacity ${rolling ? '' : 'invisible opacity-0'}`}>{dice}</div>
            )}
          </div>
        </main>

        <section
          aria-label="Controls"
          className={`flex shrink-0 flex-col items-center justify-center gap-2.5 pb-3 ${sideways ? 'w-[236px] pr-3' : 'mx-auto min-h-[138px] w-full max-w-[760px] px-3 pt-2 max-sm:min-h-[158px]'}`}
        >
          <div className="grid min-h-9 place-items-center text-center" role="status" aria-live="polite">
            {message === null ? (
              <Result state={game} />
            ) : (
              <p className="m-0 text-[0.95rem] leading-tight font-semibold text-balance text-[#e7dcc8]">{message}</p>
            )}
          </div>

          {broke ? (
            <OutOfMoney />
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
              <div className="flex gap-2" role="group" aria-label="Chip to bet with">
                {CHIP_VALUES.map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-label={`Chip of ${value}`}
                    aria-pressed={chip === value}
                    disabled={rolling || value > balance}
                    onClick={() => chooseChip(value)}
                    className={`cursor-pointer rounded-full transition enabled:hover:-translate-y-1 disabled:cursor-not-allowed disabled:opacity-35 ${chip === value ? '-translate-y-1 ring-[3px] ring-[#f0d78c] ring-offset-2 ring-offset-[#090b10]' : ''} ${focus}`}
                  >
                    <Chip value={value} size={48} />
                  </button>
                ))}
              </div>
              <div className={`flex gap-2 ${sideways ? 'flex-wrap justify-center' : ''}`}>
                <button type="button" className={`${button} ${PLAIN} max-sm:px-4`} disabled={rolling || placed.length === 0} onClick={act(undo)}>
                  Undo
                </button>
                {canRepeat ? (
                  <button type="button" className={`${button} ${PLAIN} max-sm:px-4`} onClick={act(repeat)}>
                    Rebet {formatChips(again)}
                  </button>
                ) : (
                  <button type="button" className={`${button} ${PLAIN} max-sm:px-4`} disabled={rolling || !canClear} onClick={act(clear)}>
                    Clear
                  </button>
                )}
                <button type="button" className={`${button} ${GOLD} min-w-[104px]`} disabled={rolling || total === 0} onClick={act(roll)}>
                  Roll
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/** Whether a point is on, as the marker on a real table shows it. */
function Puck({ state }: { state: CrapsState }) {
  const on = state.point !== null;
  return (
    <p className="absolute inset-x-0 bottom-[14%] m-0 flex items-center justify-center gap-3 text-lg font-bold">
      <span
        className={`grid size-12 place-items-center rounded-full border-[3px] text-sm font-extrabold ${on ? 'border-[#17181d] bg-white text-[#17181d]' : 'border-white/70 bg-[#17181d] text-white'}`}
      >
        {on ? 'ON' : 'OFF'}
      </span>
      {on ? `Point is ${state.point}` : 'Come-out roll'}
    </p>
  );
}

function Result({ state }: { state: CrapsState }) {
  const { dice, net, message, results } = state;
  if (!dice) return null;
  const decided = Object.keys(results).length > 0;
  return (
    <p className="m-0 flex animate-status flex-wrap items-center justify-center gap-x-3 gap-y-1 leading-tight font-bold">
      <DiceIcons dice={dice} />
      <span className="text-xl font-extrabold text-[#f0d78c] tabular-nums">{dice[0] + dice[1]}</span>
      <span className="text-[0.95rem] text-[#e7dcc8]">{message}</span>
      {decided && (
        <span className={`text-lg tabular-nums ${net > 0 ? 'text-[#a7f3c3]' : net < 0 ? 'text-[#ffc2c2]' : 'text-[#f7f2e8]'}`}>
          {net > 0 ? '+' : net < 0 ? '−' : ''}
          {formatChips(Math.abs(net))}
        </span>
      )}
    </p>
  );
}

/** Recent rolls, newest first. Red marks a seven that ended a point, green a point that was made. */
function History({ rolls }: { rolls: CrapsRoll[] }) {
  return (
    <ol
      aria-label="Recent rolls, newest first"
      className="mx-auto mt-0 mb-2 flex h-7 w-full max-w-[1240px] shrink-0 list-none gap-1 overflow-hidden px-4 sm:px-5 [@media(max-height:620px)]:hidden"
    >
      {rolls.map((roll, index) => {
        let look = 'bg-[#1d212a] text-[#e7dcc8]';
        if (roll.sevenOut) look = 'bg-[#a32834] text-white';
        if (roll.made) look = 'bg-[#12834a] text-white';
        return (
          <li
            key={rolls.length - index}
            className={`grid w-8 shrink-0 place-items-center rounded-md text-sm font-extrabold tabular-nums ${look} ${index === 0 ? 'ring-2 ring-[#f0d78c] ring-inset' : 'opacity-80'}`}
          >
            {roll.total}
          </li>
        );
      })}
    </ol>
  );
}
