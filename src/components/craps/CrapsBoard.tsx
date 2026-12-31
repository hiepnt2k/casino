import type { ReactNode } from 'react';
import { HARD, POINTS, type CrapsBet, type Point } from '@/lib/craps/bets';
import { refusal, type CrapsState } from '@/lib/craps/engine';
import { formatChips } from '../blackjack/Chip';
import { focus } from '../tableButtons';
import { LABELS } from './labels';

const ONE_ROLL_SPOTS: CrapsBet[] = ['two', 'three', 'eleven', 'twelve', 'anyCraps'];

interface Props {
  state: CrapsState;
  onBet: (id: CrapsBet) => void;
}

/** The betting layout, one row per kind of bet. */
export function CrapsBoard({ state, onBet }: Props) {
  const spot = (id: CrapsBet, look: string, body?: ReactNode) => (
    <Spot key={id} id={id} state={state} look={look} onBet={onBet}>
      {body}
    </Spot>
  );

  return (
    <div className="craps-board h-full w-full gap-1.5">
      <div className="grid grid-cols-6 gap-1.5">
        {POINTS.map((n) =>
          spot(
            `place${n}`,
            'border-[#f0d78c]/70 bg-black/15 text-[#f0d78c]',
            <>
              <span className="font-display text-[1.7rem] leading-none font-bold lining-nums sm:text-[2.1rem] [@media(max-height:480px)]:text-2xl">{n}</span>
              {state.point === n && (
                <span className="absolute -top-1 -right-1 grid size-7 place-items-center rounded-full border-2 border-[#17181d] bg-white text-[0.62rem] font-extrabold text-[#17181d] shadow-md max-sm:-top-2 max-sm:-right-1.5 max-sm:size-[1.35rem] max-sm:text-[0.55rem] [@media(max-height:480px)]:-top-2 [@media(max-height:480px)]:-right-1.5 [@media(max-height:480px)]:size-[1.35rem] [@media(max-height:480px)]:text-[0.55rem]">
                  ON
                </span>
              )}
              <span className="absolute inset-x-0 bottom-0 flex justify-center gap-0.5">
                <Tag label="C" bet={state.bets[`come${n}`]} className="bg-[#1d4f9c]" />
                <Tag label="DC" bet={state.bets[`dont${n}`]} className="bg-[#8f2430]" />
              </span>
            </>,
          ),
        )}
      </div>
      <div className="grid grid-cols-[1fr_2fr] gap-1.5">
        {spot('dontCome', 'border-[#ff9a9a]/70 text-[#ffd0d0]')}
        {spot('come', 'border-[#8dbaff]/80 bg-[#1d4f9c]/30 text-[#cfe1ff]')}
      </div>
      <div className="grid">
        {spot(
          'field',
          'border-[#f0d78c]/70 text-[#f7e6b0]',
          <span className="flex flex-wrap items-baseline justify-center gap-x-3">
            <Name id="field" />
            <span className="text-sm font-bold tracking-wide sm:text-lg [@media(max-height:480px)]:text-sm">2 · 3 · 4 · 9 · 10 · 11 · 12</span>
          </span>,
        )}
      </div>
      <div className="grid grid-cols-[2fr_1fr] gap-1.5">
        {spot('dontPass', 'border-[#ff9a9a]/70 text-[#ffd0d0]')}
        {spot('dontOdds', 'border-dashed border-[#ff9a9a]/70 text-[#ffd0d0]')}
      </div>
      <div className="grid grid-cols-[2fr_1fr] gap-1.5">
        {spot('pass', 'border-[#f0d78c] bg-[#f0d78c]/15 text-[#ffeeb5]')}
        {spot('passOdds', 'border-dashed border-[#f0d78c]/80 text-[#ffeeb5]')}
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {HARD.map((n) => spot(`hard${n}`, 'border-white/35 text-[#f6f1e7]'))}
        {spot('any7', 'border-white/35 text-[#f6f1e7]')}
      </div>
      <div className="grid grid-cols-5 gap-1.5">{ONE_ROLL_SPOTS.map((id) => spot(id, 'border-white/35 text-[#f6f1e7]'))}</div>
    </div>
  );
}

function Name({ id }: { id: CrapsBet }) {
  const big = ['pass', 'dontPass', 'come', 'dontCome', 'field'].includes(id);
  return (
    <span className={`leading-tight font-bold whitespace-nowrap ${big ? 'font-display text-lg max-[350px]:text-base sm:text-2xl [@media(max-height:680px)]:text-lg' : 'text-[0.82rem] max-[350px]:text-xs sm:text-base [@media(max-height:480px)]:text-[0.78rem]'}`}>
      {LABELS[id].name}
    </span>
  );
}

interface SpotProps {
  id: CrapsBet;
  state: CrapsState;
  look: string;
  onBet: (id: CrapsBet) => void;
  /** Replaces the plain name. */
  children?: ReactNode;
}

function Spot({ id, state, look, onBet, children }: SpotProps) {
  const bet = state.bets[id] ?? 0;
  // A number also answers for the come bets that sit on it.
  const n = id.startsWith('place') ? (id.slice(5) as `${Point}`) : null;
  const decided = (n ? [id, `come${n}` as const, `dont${n}` as const] : [id]).filter((key) => state.results[key] !== undefined);
  const result = decided.length > 0 ? decided.reduce((sum, key) => sum + (state.results[key] ?? 0), 0) : undefined;
  // A closed spot still answers a tap, with the reason. While the dice roll nothing should fade.
  const closed = !state.rolling && bet === 0 && refusal(state, id) !== null;
  const { name, pays } = LABELS[id];
  let glow = '';
  let badge = 'bg-[#4a5160]';
  if (result && result > 0) {
    glow = 'craps-won';
    badge = 'bg-[#0f8a4c]';
  } else if (result && result < 0) {
    glow = 'craps-lost';
    badge = 'bg-[#a32834]';
  }
  return (
    <button
      type="button"
      aria-label={`${name}, pays ${pays}. Bet ${formatChips(bet)}`}
      aria-disabled={closed || state.rolling}
      onClick={() => onBet(id)}
      className={`relative flex min-h-0 min-w-0 cursor-pointer flex-col items-center justify-center rounded-lg border-2 px-1 text-center whitespace-nowrap max-sm:px-0 [@media(max-height:480px)]:flex-row [@media(max-height:480px)]:gap-x-1.5 transition-[filter,opacity] hover:brightness-125 ${look} ${closed ? 'opacity-50' : ''} ${glow} ${focus}`}
    >
      {children ?? <Name id={id} />}
      <span className="flex min-h-[1.1rem] items-center text-[0.7rem] leading-none font-semibold tabular-nums max-[400px]:text-[0.66rem] sm:text-xs">
        {bet > 0 ? (
          <span className="flex items-center gap-1 rounded-full bg-[#f0d78c] py-[3px] pr-2 pl-1 leading-none max-[400px]:px-1.5 font-extrabold text-[#1a1408]">
            <span className="size-2.5 rounded-full border-2 max-[400px]:hidden border-white bg-[#b3262e]" />
            {formatChips(bet)}
          </span>
        ) : (
          <span className="opacity-80">{pays}</span>
        )}
      </span>
      {result !== undefined && (
        <span
          className={`absolute -top-2 -left-1.5 z-[1] max-sm:-top-2.5 max-sm:py-0.5 max-sm:text-[0.62rem] [@media(max-height:480px)]:-top-2.5 rounded-full px-1.5 py-[3px] text-[0.7rem] leading-none font-extrabold text-white tabular-nums shadow-md ${badge}`}
        >
          {result > 0 ? '+' : result < 0 ? '−' : ''}
          {formatChips(Math.abs(result))}
        </span>
      )}
    </button>
  );
}

/** A come bet that has moved onto a number. */
function Tag({ label, bet, className }: { label: string; bet?: number; className: string }) {
  if (!bet) return null;
  return (
    <span className={`translate-y-1/2 rounded-full px-1.5 py-0.5 text-[0.62rem] leading-none font-extrabold text-white shadow ${className}`}>
      <span className="max-sm:sr-only">{label} </span>
      {formatChips(bet)}
    </span>
  );
}
