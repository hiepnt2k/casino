import { useEffect, useMemo, useRef } from 'react';
import type { BacWinner } from '@/lib/baccarat/engine';
import { ROAD_ROWS, bigRoad } from '@/lib/baccarat/road';

const CELL = 13;
const MIN_COLS = 90;
const COLOR = { player: '#6fa8ff', banker: '#ff7b7b' };

/** The scoreboard of this shoe: blue rings for Player, red for Banker, a green stroke for ties. */
export function BigRoad({ history }: { history: BacWinner[] }) {
  const box = useRef<HTMLDivElement>(null);
  const marks = useMemo(() => bigRoad(history), [history]);
  const lastCol = marks.reduce((max, mark) => Math.max(max, mark.col), 0);
  const cols = Math.max(MIN_COLS, lastCol + 2);
  const count = (winner: BacWinner) => history.filter((entry) => entry === winner).length;

  // Follow the newest column once the road is wider than the screen.
  useEffect(() => {
    const el = box.current;
    if (el) el.scrollLeft = (lastCol + 3) * CELL - el.clientWidth;
  }, [lastCol]);

  return (
    <section aria-label="Results of this shoe" className="bac-road mx-auto w-full max-w-[1120px] shrink-0 items-center gap-3 px-3 pb-2 sm:px-5">
      <dl className="m-0 grid shrink-0 grid-cols-[auto_auto] gap-x-2 text-sm leading-[1.6] font-bold tabular-nums">
        <dt className="text-[#8dbaff]">Player</dt>
        <dd className="m-0 text-right">{count('player')}</dd>
        <dt className="text-[#ff9a9a]">Banker</dt>
        <dd className="m-0 text-right">{count('banker')}</dd>
        <dt className="text-[#86efac]">Tie</dt>
        <dd className="m-0 text-right">{count('tie')}</dd>
      </dl>
      <div ref={box} className="min-w-0 flex-1 overflow-x-auto rounded-md bg-[#f6f1e7]/[0.06] [scrollbar-width:none]" aria-hidden>
        <svg width={cols * CELL} height={ROAD_ROWS * CELL} className="block">
          <defs>
            <pattern id="bac-grid" width={CELL} height={CELL} patternUnits="userSpaceOnUse">
              <path d={`M${CELL} 0V${CELL}H0`} fill="none" stroke="#f0d78c" strokeOpacity="0.16" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#bac-grid)" />
          {marks.map((mark) => (
            <g key={`${mark.col}-${mark.row}`} transform={`translate(${(mark.col + 0.5) * CELL - 0.5} ${(mark.row + 0.5) * CELL - 0.5})`}>
              {mark.side && <circle r="4.3" fill="none" stroke={COLOR[mark.side]} strokeWidth="2.2" />}
              {mark.ties > 0 && <path d="M-4.500 4.500L4.500-4.500" stroke="#4ade80" strokeWidth="2" strokeLinecap="round" />}
            </g>
          ))}
        </svg>
      </div>
    </section>
  );
}
