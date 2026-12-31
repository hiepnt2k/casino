'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { Dice as DicePair } from '@/lib/craps/engine';
import { THROW_MS, createDiceScene, type DiceScene } from './diceScene';

/** Pips on a three by three grid, by cell. */
const PIPS: Record<number, number[]> = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function Face({ value, className = '' }: { value: number; className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 30 30" className={className} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#e8404a" />
          <stop offset="1" stopColor="#9c121e" />
        </linearGradient>
      </defs>
      <rect width="30" height="30" rx="7" fill={`url(#${id})`} />
      {PIPS[value].map((cell) => (
        <circle key={cell} cx={7.5 + (cell % 3) * 7.5} cy={7.5 + Math.floor(cell / 3) * 7.5} r="2.7" fill="#fff6e6" />
      ))}
    </svg>
  );
}

interface Props {
  dice: DicePair;
  rolling: boolean;
  round: number;
  /** Placement of the box. */
  className?: string;
}

/** Two dice thrown across the box they fill. */
export function Dice({ dice, rolling, round, className = 'inset-0' }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<DiceScene | null>(null);
  const [flat, setFlat] = useState(false);
  /** Goes up when the browser hands back a lost graphics context. */
  const [restored, setRestored] = useState(0);
  const [first, second] = dice;

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    scene.current = createDiceScene(element);
    if (!scene.current && !element.getContext('webgl')?.isContextLost()) setFlat(true);
    const lost = (event: Event) => event.preventDefault();
    const back = () => setRestored((n) => n + 1);
    element.addEventListener('webglcontextlost', lost);
    element.addEventListener('webglcontextrestored', back);
    return () => {
      element.removeEventListener('webglcontextlost', lost);
      element.removeEventListener('webglcontextrestored', back);
    };
  }, [restored]);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const still = !rolling || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const start = performance.now();
    let ms = still ? THROW_MS : 0;
    let frame = 0;
    const draw = () => scene.current?.draw([first, second], ms);
    const step = (now: number) => {
      ms = Math.max(0, now - start);
      draw();
      if (ms < THROW_MS) frame = requestAnimationFrame(step);
    };
    if (still) draw();
    else frame = requestAnimationFrame(step);
    const observer = new ResizeObserver(draw);
    observer.observe(element);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [first, second, rolling, round, restored]);

  return (
    <div className={`absolute ${className}`} role="img" aria-label={rolling ? 'The dice are rolling' : `Dice show ${first} and ${second}`}>
      {flat ? (
        <span className="flex h-full items-center justify-center gap-4">
          {!rolling && dice.map((value, i) => <Face key={i} value={value} className="size-20" />)}
        </span>
      ) : (
        <canvas ref={canvas} className="block h-full w-full" />
      )}
    </div>
  );
}

/** Flat dice for a line of text. */
export function DiceIcons({ dice }: { dice: DicePair }) {
  return (
    <span className="flex shrink-0 gap-1" aria-hidden>
      {dice.map((value, i) => (
        <Face key={i} value={value} className="size-7" />
      ))}
    </span>
  );
}
