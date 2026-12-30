import { useState } from 'react';
import { payout, type RouletteBets } from '@/lib/roulette/engine';
import { SPOTS, colorOf, odds, type Spot } from '@/lib/roulette/spots';
import { POCKET_FILL } from './colors';

const spots = [...SPOTS.values()];
const boxes = spots.filter((spot) => spot.box);
const lines = spots.filter((spot) => !spot.box);
const CHIP_COLORS: [number, string][] = [
  [500, '#6a3aa8'],
  [100, '#23262e'],
  [25, '#1c7a45'],
  [5, '#b3262e'],
];

interface Props {
  bets: RouletteBets;
  /** Winning number, once the ball has landed. */
  result: number | null;
  /** Upright table for narrow screens. */
  upright: boolean;
  /** Null while no bets are taken. */
  onPlace: ((spot: string) => void) | null;
  onPoint: (spot: Spot | null) => void;
}

/** The betting layout. Lines between numbers take bets too: splits, streets and corners. */
export function BetBoard({ bets, result, upright, onPlace, onPoint }: Props) {
  const [pointed, setPointed] = useState<Spot | null>(null);
  // Table units to pixels: along the table, then across it.
  const A = upright ? 34 : 56;
  const B = upright ? 80 : 62;
  const rect = ({ a, b, w, h }: Pick<Spot, 'a' | 'b' | 'w' | 'h'>) =>
    upright
      ? { x: (5 - b - h / 2) * B, y: (a - w / 2) * A, width: h * B, height: w * A }
      : { x: (a - w / 2) * A, y: (b - h / 2) * B, width: w * A, height: h * B };
  const center = (spot: Spot) => (upright ? { x: (5 - spot.b) * B, y: spot.a * A } : { x: spot.a * A, y: spot.b * B });

  const point = (spot: Spot | null) => {
    setPointed(spot);
    onPoint(spot);
  };
  const lit = onPlace && pointed && !(pointed.box && pointed.numbers.length === 1) ? pointed.numbers : [];

  const target = (spot: Spot) => ({
    role: 'button',
    'aria-label': `${spot.label}, pays ${odds(spot)} to 1. Bet ${bets[spot.id] ?? 0}`,
    'aria-disabled': !onPlace,
    tabIndex: onPlace && spot.box ? 0 : -1,
    onClick: () => onPlace?.(spot.id),
    onKeyDown: (event: React.KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (!event.repeat) onPlace?.(spot.id);
    },
    onPointerEnter: () => point(spot),
    onPointerLeave: () => point(null),
    className: `outline-none ${onPlace ? 'cursor-pointer' : ''}`,
  });

  const width = (upright ? 5 * B : 14 * A) + 4;
  const height = (upright ? 14 * A : 5 * B) + 4;
  return (
    <svg
      viewBox={`-2 -2 ${width} ${height}`}
      className="block h-full max-h-full w-full max-w-full touch-manipulation select-none"
      role="group"
      aria-label="Betting table"
    >
      {boxes.map((spot) => {
        const area = rect(spot);
        const { x, y } = center(spot);
        const single = spot.numbers.length === 1;
        const wins = result !== null && spot.numbers.includes(result);
        let fill = 'rgba(0,0,0,0.12)';
        if (single) fill = POCKET_FILL[colorOf(spot.numbers[0])];
        if (spot.id === 'red' || spot.id === 'black') fill = POCKET_FILL[spot.id];
        return (
          <g key={spot.id} {...target(spot)} className={`${target(spot).className} roulette-box`}>
            <rect {...area} fill={fill} stroke="#f0d78c" strokeOpacity="0.75" strokeWidth="1.5" />
            <rect {...area} className="roulette-shine" fill="#fff" opacity={single && lit.includes(spot.numbers[0]) ? 0.28 : 0} />
            <text
              x={x}
              y={upright && spot.numbers.length === 18 ? y - 11 : y}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#fffaf0"
              fontWeight="800"
              fontSize={single ? 21 : spot.numbers.length === 12 && spot.id.startsWith('col') ? 15 : 16}
            >
              {spot.id.startsWith('col') ? '2 to 1' : spot.label}
            </text>
            {wins && (
              <rect
                x={area.x + 2}
                y={area.y + 2}
                width={area.width - 4}
                height={area.height - 4}
                fill="none"
                stroke="#ffe9a3"
                strokeWidth={single ? 4 : 2.5}
                pointerEvents="none"
              />
            )}
          </g>
        );
      })}

      {lines.map((spot) => (
        <rect key={spot.id} {...rect(spot)} {...target(spot)} fill="#ffe9a3" fillOpacity={onPlace && pointed === spot ? 0.75 : 0} />
      ))}

      {Object.entries(bets).map(([id, bet]) => {
        const spot = SPOTS.get(id);
        if (!spot) return null;
        const { x, y } = center(spot);
        const back = result === null ? 0 : payout(id, bet, result);
        // Beside the label on wide boxes, so both can be read.
        const wide = spot.box && spot.numbers.length > 1;
        let dx = 0;
        if (wide && !upright && !id.startsWith('col')) dx = rect(spot).width / 2 - 20;
        if (id.startsWith('col') && upright) dx = 20;
        let dy = 0;
        if (wide && upright && !id.startsWith('col')) dy = rect(spot).height / 2 - 18;
        if (id.startsWith('col') && !upright) dy = 18;
        return (
          <g key={id} transform={`translate(${x + dx} ${y + dy})`} opacity={result !== null && back === 0 ? 0.4 : 1} pointerEvents="none">
            <BoardChip amount={bet} won={back > 0} />
          </g>
        );
      })}
    </svg>
  );
}

function BoardChip({ amount, won }: { amount: number; won: boolean }) {
  const color = CHIP_COLORS.find(([value]) => amount >= value)?.[1] ?? '#b3262e';
  const text = amount >= 1000 ? `${Math.floor(amount / 100) / 10}k` : String(amount);
  return (
    <>
      {won && <circle r="17" fill="none" stroke="#ffe9a3" strokeWidth="3" />}
      <circle r="14" cy="1.5" fill="#000" opacity="0.4" />
      <circle r="14" fill={color} />
      <circle r="12.2" fill="none" stroke="#f4efe3" strokeWidth="3.6" strokeDasharray="6.390 6.390" />
      <circle r="10.4" fill={color} />
      <text textAnchor="middle" dominantBaseline="central" fill="#fff" fontSize={text.length > 3 ? 8 : 10} fontWeight="800">
        {text}
      </text>
    </>
  );
}
