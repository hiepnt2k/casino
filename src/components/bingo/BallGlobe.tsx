'use client';

import { useEffect, useRef } from 'react';
import { Globe } from './globeScene';

interface Props {
  /** Balls already drawn. */
  called: number[];
  blowing: boolean;
}

/** How long the balls keep moving after the air stops. */
const SETTLE_MS = 2500;

export function BallGlobe({ called, blowing }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const globe = useRef<Globe | null>(null);
  const out = called.join();

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const taken = new Set(out.split(',').map(Number));
    const first = !globe.current;
    const scene = (globe.current ??= new Globe());
    scene.setInside(Array.from({ length: 75 }, (_, i) => i + 1).filter((n) => !taken.has(n)));
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still || (first && !blowing)) scene.settle();
    const draw = () => scene.draw(element);
    const observer = new ResizeObserver(draw);
    observer.observe(element);
    let frame = 0;
    if (!still && (blowing || !first)) {
      const start = performance.now();
      let last = start;
      const step = (now: number) => {
        const dt = Math.min(Math.max(now - last, 0) / 1000, 1 / 30);
        last = now;
        scene.step(dt / 2, blowing);
        scene.step(dt / 2, blowing);
        draw();
        if (blowing || now - start < SETTLE_MS) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [out, blowing]);

  return <canvas ref={canvas} className="block h-full w-full object-contain" aria-hidden />;
}
