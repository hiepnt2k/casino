import type { CSSProperties } from 'react';
import { WHEEL, colorOf } from '@/lib/roulette/spots';
import { POCKET_FILL } from './colors';

const STEP = 360 / WHEEL.length;

/** Where the wheel comes to rest after a round. Fixed per round, so a reload shows the same picture. */
function restAngle(round: number): number {
  return (round * 137) % 360;
}

function pocketAngle(n: number): number {
  return WHEEL.indexOf(n) * STEP;
}

function point(radius: number, angle: number): string {
  const rad = ((angle - 90) * Math.PI) / 180;
  return `${(radius * Math.cos(rad)).toFixed(2)} ${(radius * Math.sin(rad)).toFixed(2)}`;
}

const SLICE = `M${point(88, -STEP / 2)}A88 88 0 0 1 ${point(88, STEP / 2)}L${point(48, STEP / 2)}A48 48 0 0 0 ${point(48, -STEP / 2)}Z`;

interface Props {
  round: number;
  spinning: boolean;
  /** Number the ball is in, or heading for. */
  result: number | null;
  /** Number the ball lay in before this spin. */
  previous: number | null;
}

export function Wheel({ round, spinning, result, previous }: Props) {
  // The ball turns against the wheel, and its angle is measured on the wheel.
  const angles = {
    '--wheel-from': `${restAngle(round - 1) - 720}deg`,
    '--wheel-to': `${restAngle(round)}deg`,
    '--ball-from': `${pocketAngle(previous ?? 0) + 360 * 9}deg`,
    '--ball-to': `${pocketAngle(result ?? 0)}deg`,
  } as CSSProperties;

  return (
    <svg
      viewBox="-112 -112 224 224"
      className="roulette-wheel"
      role="img"
      aria-label={spinning ? 'The wheel is spinning' : result === null ? 'Roulette wheel' : `The ball is on ${result}`}
      data-spinning={spinning}
      style={angles}
    >
      <defs>
        <radialGradient id="rl-wood">
          <stop offset="0.8" stopColor="#3a2114" />
          <stop offset="0.92" stopColor="#8a5a34" />
          <stop offset="1" stopColor="#4d2f1b" />
        </radialGradient>
        <radialGradient id="rl-cone" cx="0.4" cy="0.35">
          <stop offset="0" stopColor="#a06b3d" />
          <stop offset="1" stopColor="#4a2a17" />
        </radialGradient>
        <radialGradient id="rl-ball" cx="0.35" cy="0.3">
          <stop offset="0" stopColor="#fff" />
          <stop offset="1" stopColor="#b9bcc4" />
        </radialGradient>
        <linearGradient id="rl-gold" x2="0" y2="1">
          <stop offset="0" stopColor="#f8e6a8" />
          <stop offset="1" stopColor="#b8892d" />
        </linearGradient>
      </defs>
      <circle r="110" fill="url(#rl-wood)" stroke="#e4c36a" strokeWidth="2" />
      <g className="roulette-rotor" key={spinning ? `spin-${round}` : 'rest'}>
        {WHEEL.map((n) => (
          <g key={n} transform={`rotate(${pocketAngle(n)})`}>
            <path d={SLICE} fill={POCKET_FILL[colorOf(n)]} stroke="#e4c36a" strokeWidth="0.7" />
            <text y="-73.5" textAnchor="middle" fill="#fffaf0" fontSize="10" fontWeight="800">
              {n}
            </text>
          </g>
        ))}
        <circle r="88" fill="none" stroke="#e4c36a" strokeWidth="1.6" />
        <circle r="67" fill="none" stroke="#e4c36a" strokeWidth="0.9" />
        <circle r="48" fill="url(#rl-cone)" stroke="#e4c36a" strokeWidth="1.6" />
        {[0, 90, 180, 270].map((turn) => (
          <g key={turn} transform={`rotate(${turn})`}>
            <path d="M-2.2 0L-1.3-30H1.300L2.2 0z" fill="url(#rl-gold)" />
            <circle cy="-31" r="4" fill="url(#rl-gold)" />
          </g>
        ))}
        <circle r="11" fill="url(#rl-gold)" stroke="#8a6a1c" strokeWidth="0.8" />
        <circle r="5" fill="#f8e6a8" />
        {(spinning || result !== null) && (
          <g className="roulette-ball">
            <circle className="roulette-ball-drop" r="4.6" fill="url(#rl-ball)" stroke="#5c5f68" strokeWidth="0.4" />
          </g>
        )}
      </g>
    </svg>
  );
}
