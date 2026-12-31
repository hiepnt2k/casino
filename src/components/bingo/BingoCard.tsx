import { FREE_CELL, LETTERS, readCard, type BingoCard as Card } from '@/lib/bingo/engine';
import { formatChips } from '../blackjack/Chip';
import { BALL_COLORS } from './Ball';

interface Props {
  card: Card;
  index: number;
  called: Set<number>;
  stake: number;
  drawing: boolean;
}

/** One paper card. Its cell size comes from .bingo-cards in globals.css. */
export function BingoCard({ card, index, called, stake, drawing }: Props) {
  const { marked, winning, waiting, prize } = readCard(card, called);
  let caption = `Card ${index + 1}`;
  if (prize) caption = `${prize.name} · ${formatChips(prize.pays * stake)}`;
  else if (drawing && waiting.size > 0) caption = '1 to go';
  return (
    <section
      aria-label={`Card ${index + 1}${prize ? `, ${prize.name}` : ''}`}
      className={`bingo-card ${prize ? 'bingo-card-won' : ''}`}
    >
      <div className="grid grid-cols-5" aria-hidden>
        {LETTERS.map((letter, i) => (
          <span
            key={letter}
            className="grid h-[calc(var(--cell)*0.86)] place-items-center font-display text-[calc(var(--cell)*0.68)] leading-none font-bold text-white"
            style={{ background: `linear-gradient(180deg, ${BALL_COLORS[i][1]}, ${BALL_COLORS[i][2]})` }}
          >
            {letter}
          </span>
        ))}
      </div>
      <ol className="m-0 grid list-none grid-cols-5 gap-px bg-[#cbbd9f] p-0 pt-px">
        {card.map((number, cell) => {
          const free = cell === FREE_CELL;
          return (
            <li
              key={cell}
              aria-label={`${free ? 'Free' : number}${marked[cell] && !free ? ', marked' : ''}`}
              className={`relative grid h-[var(--cell)] place-items-center text-[calc(var(--cell)*0.46)] leading-none font-extrabold tabular-nums ${
                winning.has(cell) ? 'bg-[#ffe08a]' : drawing && waiting.has(cell) ? 'bingo-waiting' : 'bg-[#fbf6ea]'
              }`}
            >
              {free ? (
                <svg viewBox="0 0 24 24" className="w-[74%] fill-[#c9a227]" aria-hidden>
                  <path d="m12 1.8 3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3l-5.3-5 7.200-.9z" />
                </svg>
              ) : (
                <>
                  {marked[cell] && <span className="bingo-dab" aria-hidden />}
                  <span className={`relative ${marked[cell] ? 'text-white' : 'text-[#23252d]'}`}>{number}</span>
                </>
              )}
            </li>
          );
        })}
      </ol>
      <p
        className={`m-0 grid h-[calc(var(--cell)*0.8)] place-items-center text-[calc(var(--cell)*0.42)] leading-none font-extrabold whitespace-nowrap ${prize ? 'bg-[linear-gradient(180deg,#f0d78c,#c9a227)] text-[#1a1408]' : 'bg-[#2a2016] text-[#e7dcc8]'}`}
      >
        {caption}
      </p>
    </section>
  );
}
