import { PRIZES, type PrizeId } from '@/lib/bingo/engine';

const row = (n: number) => [0, 1, 2, 3, 4].map((i) => n * 5 + i);
const DIAGONAL = [0, 6, 12, 18, 24];

/** An example of each pattern. */
const EXAMPLES: Record<PrizeId, number[]> = {
  line: row(1),
  corners: [0, 4, 20, 24],
  two: [...row(1), ...row(3)],
  three: [...row(0), ...row(2), ...row(4)],
  cross: [...DIAGONAL, 4, 8, 16, 20],
  four: [...row(0), ...row(1), ...row(3), ...row(4)],
  five: Array.from({ length: 25 }, (_, i) => i),
};

/** What each pattern pays, lit up while a card has it. */
export function PrizeTable({ won }: { won: Set<PrizeId> }) {
  return (
    <ul className="m-0 grid w-full list-none grid-cols-7 gap-1 p-0 sm:gap-1.5 [@media(max-height:600px)_and_(max-width:639px)]:hidden" aria-label="Prizes for each card, times its price">
      {PRIZES.map(({ id, name, pays }) => (
        <li
          key={id}
          className={`flex min-w-0 items-center justify-center gap-1.5 rounded-lg border px-0.5 py-1 leading-none transition-colors max-sm:flex-col max-sm:gap-1 ${won.has(id) ? 'border-[#f0d78c] bg-[#f0d78c] text-[#1a1408]' : 'border-[#e4c36a]/30 bg-black/25 text-[#f0d78c]'}`}
        >
          <svg viewBox="0 0 25 25" className="w-5 shrink-0 fill-current sm:w-7 [@media(max-height:480px)]:w-5" aria-hidden>
            {Array.from({ length: 25 }, (_, cell) => (
              <rect
                key={cell}
                x={(cell % 5) * 5 + 0.4}
                y={Math.floor(cell / 5) * 5 + 0.4}
                width="4.2"
                height="4.2"
                rx="0.9"
                opacity={EXAMPLES[id].includes(cell) ? 1 : 0.22}
              />
            ))}
          </svg>
          <span className="min-w-0 sm:text-left">
            <span className="mb-1 block text-xs font-semibold whitespace-nowrap opacity-85 max-xl:sr-only">{name}</span>
            <span className="block text-[0.82rem] font-extrabold tabular-nums sm:text-base [@media(max-height:480px)]:text-[0.82rem]">×{pays}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
