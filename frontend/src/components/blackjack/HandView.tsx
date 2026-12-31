import { CardView } from '@/components/poker/CardView';
import { handValue, isBlackjack, type BjHand, type BjOutcome } from '@/lib/blackjack/engine';
import type { Card } from '@/lib/poker/types';
import { ChipStack, formatChips } from './Chip';

const OUTCOME: Record<BjOutcome, { label: string; className: string }> = {
  blackjack: { label: 'Blackjack', className: 'bg-[#f0d78c] text-[#1a1408]' },
  win: { label: 'Win', className: 'bg-[#86efac] text-[#0b2a17]' },
  push: { label: 'Push', className: 'bg-[#e7dcc8] text-[#1a1408]' },
  lose: { label: 'Lose', className: 'bg-[#7a2a2a] text-white' },
  bust: { label: 'Bust', className: 'bg-[#7a2a2a] text-white' },
  surrender: { label: 'Surrender', className: 'bg-[#33435a] text-white' },
};

interface CardFanProps {
  cards: Card[];
  round: number;
  /** Position in the opening deal: the player is dealt first, the dealer second. */
  dealOrder: 0 | 1;
  hideHole?: boolean;
  /** Skip the opening stagger for cards that arrive after the deal. */
  late?: boolean;
  /** Overlap more, for tables with many hands. */
  tight?: boolean;
}

function CardFan({ cards, round, dealOrder, hideHole = false, late = false, tight = false }: CardFanProps) {
  return (
    <div className="flex">
      {cards.map((card, index) => {
        const hidden = hideHole && index === 1;
        const opening = index < 2 && !late;
        return (
          <div
            key={`${round}-${index}-${card.rank}${card.suit}-${hidden}`}
            className={index === 0 ? '' : tight ? '-ml-[46px]' : '-ml-[38px]'}
          >
            <CardView
              card={card}
              faceDown={hidden}
              delay={opening ? (index * 2 + dealOrder) * 130 : 0}
            />
          </div>
        );
      })}
    </div>
  );
}

function Total({ children, strong = false }: { children: React.ReactNode; strong?: boolean }) {
  return (
    <span
      className={`rounded-full px-3 py-0.5 text-sm font-extrabold whitespace-nowrap tabular-nums ${strong ? 'bg-[#f0d78c] text-[#1a1408]' : 'bg-black/55 text-[#f7f2e8]'}`}
    >
      {children}
    </span>
  );
}

export function DealerHand({ cards, hideHole, round }: { cards: Card[]; hideHole: boolean; round: number }) {
  const { total } = handValue(hideHole ? cards.slice(0, 1) : cards);
  return (
    <section aria-label="Dealer hand" className="flex flex-col items-center gap-1.5">
      <div className="bj-cards" data-hands={1}>
        <CardFan cards={cards} round={round} dealOrder={1} hideHole={hideHole} late={!hideHole} />
      </div>
      <Total>
        <span className="mr-1.5 font-semibold text-[#cbbf9f]">Dealer</span>
        {total}
      </Total>
    </section>
  );
}

interface PlayerHandProps {
  hand: BjHand;
  index: number;
  count: number;
  active: boolean;
  /** Another hand is being played. */
  waiting: boolean;
  round: number;
}

export function PlayerHand({ hand, index, count, active, waiting, round }: PlayerHandProps) {
  const { total, soft } = handValue(hand.cards);
  let label = String(total);
  if (isBlackjack(hand)) label = 'Blackjack';
  // While an ace can still drop to 1, show both totals.
  else if (soft && !hand.done) label = `${total - 10} / ${total}`;
  const result = hand.outcome ? OUTCOME[hand.outcome] : null;

  return (
    <section
      aria-label={count > 1 ? `Your hand ${index + 1} of ${count}` : 'Your hand'}
      aria-current={active || undefined}
      className={`flex flex-col items-center gap-1.5 transition-[filter] duration-200 ${waiting ? 'brightness-[0.65]' : ''}`}
    >
      <Total strong={active}>{label}</Total>
      <div className="bj-cards relative" data-hands={count}>
        <CardFan cards={hand.cards} round={round} dealOrder={0} late={hand.split} tight={count > 2} />
      </div>
      <div className="flex min-h-9 flex-wrap items-center justify-center gap-x-2 gap-y-1">
        <span className="flex items-center gap-1.5 text-sm font-bold text-[#f0d78c] tabular-nums">
          {count < 3 && <ChipStack amount={hand.bet} size={26} />}
          {formatChips(hand.bet)}
        </span>
        {result && (
          <span
            className={`animate-status rounded-full px-2.5 py-0.5 text-xs font-extrabold ${result.className}`}
          >
            {result.label}
          </span>
        )}
      </div>
    </section>
  );
}
