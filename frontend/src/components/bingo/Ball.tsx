import { LETTERS, column } from '@/lib/bingo/engine';

/** Light, main and dark shade of each letter, B to O. */
export const BALL_COLORS = [
  ['#8fc1ff', '#2166d1', '#0b2c69'],
  ['#ff9d93', '#d3242f', '#640a14'],
  ['#d9b8ff', '#7d3bc9', '#34105f'],
  ['#8df0ae', '#15924a', '#054522'],
  ['#ffd98a', '#e88a12', '#7a3d02'],
] as const;

/** A bingo ball. Everything scales with its font size. */
export function Ball({ number, className = '' }: { number: number; className?: string }) {
  const [light, main, dark] = BALL_COLORS[column(number)];
  return (
    <span
      className={`relative grid aspect-square w-[1em] shrink-0 place-items-center rounded-full shadow-[0_0.06em_0.12em_rgba(0,0,0,0.5)] ${className}`}
      style={{ background: `radial-gradient(circle at 34% 26%, ${light}, ${main} 42%, ${dark} 100%)` }}
      role="img"
      aria-label={`${LETTERS[column(number)]} ${number}`}
    >
      <span className="grid aspect-square w-[0.62em] place-content-center rounded-full bg-[radial-gradient(circle_at_40%_30%,#fff,#efe9dc)] text-center text-[#17181d]" aria-hidden>
        <span className="block text-[0.17em] leading-none font-extrabold">{LETTERS[column(number)]}</span>
        <span className="block text-[0.32em] leading-none font-extrabold tabular-nums">{number}</span>
      </span>
      <span className="absolute top-[7%] left-[20%] h-[18%] w-[34%] -rotate-[28deg] rounded-full bg-white/55 blur-[0.02em]" aria-hidden />
    </span>
  );
}
