import type { CSSProperties } from 'react';
import { LINES, REELS, ROWS, symbolAt, type SlotsState } from '@/lib/slots/engine';
import { SYMBOL_NAMES, SymbolIcon } from './SymbolIcon';

const FIRST_STOP_MS = 900;
const STAGGER_MS = 260;
/** Until the last reel stands still. */
export const SPIN_MS = FIRST_STOP_MS + STAGGER_MS * (REELS - 1);

export const LINE_COLORS = [
  '#f2c230', '#e5484d', '#3fa7ff', '#35c26b', '#c77dff',
  '#ff8a3d', '#17c3c3', '#ff6fae', '#9bd12f', '#8f9bff',
];

const INDEXES = Array.from({ length: REELS }, (_, i) => i);
const ROW_INDEXES = Array.from({ length: ROWS }, (_, i) => i);

export function Reels({ game }: { game: SlotsState }) {
  const { stops, spinning, wins, bonusCount } = game;
  const bonus = !spinning && bonusCount >= 3;
  const lit = new Set(
    wins.flatMap((win) => LINES[win.line].slice(0, win.count).map((row, reel) => `${reel}-${row}`)),
  );
  const symbols = ROW_INDEXES.map((row) =>
    INDEXES.map((reel) => SYMBOL_NAMES[symbolAt(reel, stops[reel] + row)]).join(', '),
  );

  return (
    <div
      role="img"
      aria-label={spinning ? 'The reels are spinning.' : `Reels, top to bottom: ${symbols.join('; ')}.`}
      className="slots-window relative flex overflow-hidden rounded-lg bg-[#0a0512]"
    >
      {INDEXES.map((reel) => (
        <div key={reel} className="slots-reel relative w-(--cell) overflow-hidden">
          {spinning ? (
            <SpinningReel key={game.round} reel={reel} stop={stops[reel]} previous={game.previous[reel]} />
          ) : (
            ROW_INDEXES.map((row) => {
              const symbol = symbolAt(reel, stops[reel] + row);
              const wins = lit.has(`${reel}-${row}`) || (bonus && symbol === '*');
              return <Cell key={row} symbol={symbol} wins={wins} dim={!wins && (lit.size > 0 || bonus)} />;
            })
          )}
        </div>
      ))}
      <div
        aria-hidden
        className="slots-glass pointer-events-none absolute inset-0"
      />
      {wins.length > 0 && (
        <svg
          aria-hidden
          viewBox={`0 0 ${REELS} ${ROWS}`}
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 size-full animate-status"
        >
          {wins.map((win) => {
            const points = LINES[win.line].slice(0, win.count).map((row, reel) => `${reel + 0.5},${row + 0.5}`).join(' ');
            const line = { points, fill: 'none', strokeLinejoin: 'round', strokeLinecap: 'round', vectorEffect: 'non-scaling-stroke' } as const;
            return (
              <g key={win.line}>
                <polyline {...line} stroke={LINE_COLORS[win.line]} strokeWidth="11" opacity="0.3" />
                <polyline {...line} stroke={LINE_COLORS[win.line]} strokeWidth="3.5" />
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

/** The result waits above the window while the strip runs down to it, a little past, and back. */
function SpinningReel({ reel, stop, previous }: { reel: number; stop: number; previous: number }) {
  const travel = 16 + reel * 6;
  // One extra symbol on top fills the gap while the reel overshoots.
  const passing = Array.from({ length: travel + 1 }, (_, i) => symbolAt(reel, stop - 1 + i));
  const leaving = ROW_INDEXES.map((row) => symbolAt(reel, previous + row));
  const style = {
    '--travel': travel,
    animationDuration: `${FIRST_STOP_MS + reel * STAGGER_MS}ms`,
  } as CSSProperties;
  return (
    <div className="slots-strip absolute inset-x-0 top-[calc(var(--cell)*-1)]" style={style}>
      {[...passing, ...leaving].map((symbol, i) => (
        <Cell key={i} symbol={symbol} />
      ))}
    </div>
  );
}

function Cell({ symbol, wins = false, dim = false }: { symbol: Parameters<typeof SymbolIcon>[0]['symbol']; wins?: boolean; dim?: boolean }) {
  return (
    <div
      className={`grid size-(--cell) place-items-center transition-[opacity,filter] duration-300 ${wins ? 'slots-win' : ''} ${dim ? 'opacity-40 saturate-50' : ''}`}
    >
      <SymbolIcon symbol={symbol} className="size-[76%]" />
    </div>
  );
}
