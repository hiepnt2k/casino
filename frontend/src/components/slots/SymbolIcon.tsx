import type { ReactNode } from 'react';
import { HEART, SPADE } from '@/components/GameLogos';
import type { SlotSymbol } from '@/lib/slots/engine';

export const SYMBOL_NAMES: Record<SlotSymbol, string> = {
  '7': 'Seven',
  K: 'Crown',
  B: 'Bell',
  C: 'Cherries',
  S: 'Spade',
  H: 'Heart',
  W: 'Wild',
  '*': 'Bonus chip',
};

const GRADIENTS: [id: string, stops: [offset: number, color: string][]][] = [
  ['gold', [[0, '#fff6c9'], [0.35, '#f5c840'], [0.6, '#c98a14'], [1, '#ffe48a']]],
  ['rim', [[0, '#fff2b8'], [0.5, '#d9a02a'], [1, '#8a5a0c']]],
  ['red', [[0, '#ff7a6b'], [0.45, '#e3122f'], [1, '#7d0418']]],
  ['steel', [[0, '#f1f7ff'], [0.45, '#7fa6e8'], [1, '#27418f']]],
  ['rose', [[0, '#ffb3d1'], [0.45, '#f0347f'], [1, '#870a44']]],
  ['green', [[0, '#8dffb0'], [0.5, '#12a150'], [1, '#04502a']]],
  ['violet', [[0, '#d9a6ff'], [0.5, '#8a35e0'], [1, '#3d0c78']]],
];

/** Shared paints. Render once on any page that draws symbols. */
export function SymbolDefs() {
  return (
    <svg aria-hidden width="0" height="0" className="absolute">
      <defs>
        {GRADIENTS.map(([id, stops]) => (
          <linearGradient key={id} id={`slot-${id}`} x1="0" y1="0" x2="0" y2="1">
            {stops.map(([offset, color]) => (
              <stop key={offset} offset={offset} stopColor={color} />
            ))}
          </linearGradient>
        ))}
        <radialGradient id="slot-cherry" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ff9a94" />
          <stop offset="0.4" stopColor="#e0142f" />
          <stop offset="1" stopColor="#6d0214" />
        </radialGradient>
      </defs>
    </svg>
  );
}

const SEVEN = 'M10 9h44v12C42 30 36 41 34 57H17c2-15 8-26 19-34H24v7H10z';
const rim = { stroke: 'url(#slot-rim)', strokeWidth: 3, strokeLinejoin: 'round' as const };

const ART: Record<SlotSymbol, ReactNode> = {
  '7': (
    <g>
      <path d={SEVEN} fill="url(#slot-red)" {...rim} strokeWidth={4.5} />
      <path d="M14 13h36v4H14z" fill="#fff" opacity="0.45" />
    </g>
  ),
  K: (
    <g>
      <path d="M8 20l13 12L32 11l11 21 13-12-6 28H14z" fill="url(#slot-gold)" stroke="#7a4b06" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M13 48h38v8H13z" fill="url(#slot-rim)" stroke="#7a4b06" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="8" cy="18" r="4" fill="url(#slot-cherry)" stroke="#ffe48a" />
      <circle cx="32" cy="9.5" r="4.5" fill="url(#slot-cherry)" stroke="#ffe48a" />
      <circle cx="56" cy="18" r="4" fill="url(#slot-cherry)" stroke="#ffe48a" />
      <path d="M32 34l5 6-5 6-5-6z" fill="url(#slot-steel)" stroke="#fff6c9" />
      <circle cx="21" cy="41" r="2.5" fill="url(#slot-cherry)" />
      <circle cx="43" cy="41" r="2.5" fill="url(#slot-cherry)" />
    </g>
  ),
  B: (
    <g stroke="#7a4b06" strokeWidth="1.5" strokeLinejoin="round">
      <circle cx="32" cy="54" r="5.5" fill="url(#slot-rim)" />
      <circle cx="32" cy="8" r="4" fill="url(#slot-rim)" />
      <path d="M32 9c-12 0-16 10-16 20 0 10-3 14-7 19h46c-4-5-7-9-7-19 0-10-4-20-16-20z" fill="url(#slot-gold)" />
      <path d="M8 46h48v6H8z" fill="url(#slot-rim)" />
      <path d="M23 20c-2 5-2 10-2 15" fill="none" stroke="#fffbe3" strokeWidth="3.5" strokeLinecap="round" />
    </g>
  ),
  C: (
    <g>
      <path d="M20 40C23 27 31 16 44 9M45 42c1-13 1-23-1-33" fill="none" stroke="#5fbf3f" strokeWidth="3" strokeLinecap="round" />
      <path d="M44 9C34 3 24 7 19 15c10 3 19 1 25-6z" fill="url(#slot-green)" />
      <circle cx="19" cy="45" r="13" fill="url(#slot-cherry)" />
      <circle cx="46" cy="47" r="13" fill="url(#slot-cherry)" />
      <ellipse cx="15" cy="39.5" rx="4" ry="2.8" fill="#fff" opacity="0.8" />
      <ellipse cx="42" cy="41.5" rx="4" ry="2.8" fill="#fff" opacity="0.8" />
    </g>
  ),
  S: <path d={SPADE} fill="url(#slot-steel)" stroke="#e8f0ff" strokeWidth="0.9" transform="translate(3.2 2.8) scale(2.4)" />,
  H: <path d={HEART} fill="url(#slot-rose)" stroke="#ffd3e5" strokeWidth="0.9" transform="translate(3.2 2.8) scale(2.4)" />,
  W: (
    <g>
      <path d="M32 3l8.5 18 19.5 2.5-14.2 13.5 3.7 20L32 47.5 14.5 57l3.7-20L4 23.5 23.5 21z" fill="url(#slot-green)" {...rim} />
      <rect x="2" y="24" width="60" height="19" rx="4" fill="#06331c" stroke="url(#slot-rim)" strokeWidth="2.5" />
      <text x="32" y="39" textAnchor="middle" fill="url(#slot-gold)" fontSize="17" fontWeight="800" letterSpacing="0.5">
        WILD
      </text>
    </g>
  ),
  '*': (
    <g>
      <circle cx="32" cy="32" r="29" fill="url(#slot-violet)" />
      <circle cx="32" cy="32" r="24.5" fill="none" stroke="#fbf4e2" strokeWidth="8.5" strokeDasharray="12.83 12.83" />
      <circle cx="32" cy="32" r="29" fill="none" stroke="url(#slot-rim)" strokeWidth="2" />
      <circle cx="32" cy="32" r="19.5" fill="#35106b" stroke="url(#slot-rim)" strokeWidth="2.5" />
      <text x="32" y="36.8" textAnchor="middle" fill="url(#slot-gold)" fontSize="13" fontWeight="800">
        FREE
      </text>
    </g>
  ),
};

export function SymbolIcon({ symbol, className }: { symbol: SlotSymbol; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      {ART[symbol]}
    </svg>
  );
}
