import type { BacBets, BacSpot } from '@/lib/baccarat/engine';
import { ChipStack, formatChips } from '../blackjack/Chip';
import { focus } from '../tableButtons';

const SPOTS: { id: BacSpot; label: string; pays: string; area: string; look: string; main?: boolean }[] = [
  { id: 'playerPair', label: 'Player pair', pays: '11 to 1', area: 'col-span-2', look: 'border-[#8dbaff]/60 text-[#b9d4ff]' },
  { id: 'tie', label: 'Tie', pays: '8 to 1', area: 'col-span-2', look: 'border-[#86efac]/60 text-[#b6f5cb]' },
  { id: 'bankerPair', label: 'Banker pair', pays: '11 to 1', area: 'col-span-2', look: 'border-[#ff9a9a]/60 text-[#ffc6c6]' },
  { id: 'player', label: 'Player', pays: '1 to 1', area: 'col-span-3', look: 'border-[#8dbaff]/80 bg-[#1d4f9c]/35 text-[#cfe1ff]', main: true },
  { id: 'banker', label: 'Banker', pays: '1 to 1 · 6 pays half', area: 'col-span-3', look: 'border-[#ff9a9a]/80 bg-[#8f2430]/40 text-[#ffdada]', main: true },
];

interface Props {
  bets: BacBets;
  /** What each spot got back, once the coup is settled. */
  returned: BacBets | null;
  /** Null while no bets are taken. */
  onPlace: ((spot: BacSpot) => void) | null;
}

export function BetSpots({ bets, returned, onPlace }: Props) {
  return (
    <div className="bac-spots grid grid-cols-6 gap-2">
      {SPOTS.map((spot) => {
        const bet = bets[spot.id];
        const back = returned?.[spot.id] ?? 0;
        const lost = returned !== null && bet > 0 && back === 0;
        const won = back > bet;
        return (
          <button
            key={spot.id}
            type="button"
            aria-label={`${spot.label}, pays ${spot.pays}. Bet ${formatChips(bet)}`}
            disabled={!onPlace}
            onClick={() => onPlace?.(spot.id)}
            data-main={spot.main}
            data-bet={bet > 0}
            className={`bac-spot relative flex min-w-0 items-center justify-center rounded-xl border-2 px-1 transition enabled:cursor-pointer enabled:hover:brightness-125 enabled:active:translate-y-px ${spot.area} ${spot.look} ${won ? 'bac-won' : ''} ${lost ? 'opacity-45' : ''} ${focus}`}
          >
            <span className={`bac-spot-name min-w-0 text-center ${bet > 0 ? 'max-sm:mr-11 sm:mr-14' : ''}`}>
              <span className={`block leading-tight font-bold ${spot.main ? 'font-display text-[1.7rem]' : 'text-[0.82rem] sm:text-base'}`}>
                {spot.label}
              </span>
              <span className="bac-spot-pays block text-[0.7rem] leading-tight font-semibold opacity-80 sm:text-xs">{spot.pays}</span>
            </span>
            {bet > 0 && (
              <span className="bac-spot-bet absolute right-1 flex w-11 flex-col items-center gap-0.5 sm:right-2 sm:w-14">
                <span className="bac-spot-chips">
                  <ChipStack amount={bet} size={26} />
                </span>
                <span className="text-xs leading-none font-extrabold text-[#f0d78c] tabular-nums">
                  {won ? `+${formatChips(back - bet)}` : formatChips(bet)}
                </span>
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
