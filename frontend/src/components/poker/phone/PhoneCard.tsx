import type { Card } from '@/lib/poker/types';
import { SUIT_SYMBOLS } from '@/lib/poker/types';

interface Props {
  card?: Card | null;
  faceDown?: boolean;
  delay?: number;
}

/** A playing card sized by the --card width around it, with one big index to read at arm's length. */
export function PhoneCard({ card, faceDown = false, delay = 0 }: Props) {
  if (!card) return <div className="phone-card border border-dashed border-[#fff4d6]/20 bg-black/15" />;

  if (faceDown) {
    return (
      <div
        className="phone-card animate-deal border border-[#e4c36a] bg-[repeating-linear-gradient(45deg,#1b3a69_0_2px,#132c52_2px_5px)] shadow-[0_2px_5px_rgba(0,0,0,0.4)]"
        style={{ animationDelay: `${delay}ms` }}
      />
    );
  }

  const red = card.suit === 'hearts' || card.suit === 'diamonds';
  return (
    <div
      className={`phone-card animate-deal overflow-hidden bg-[linear-gradient(165deg,#fffdf8,#efe7d8)] shadow-[0_3px_8px_rgba(0,0,0,0.4)] ${red ? 'text-[#c81e3a]' : 'text-[#1c1915]'}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <b className="absolute top-[0.12em] left-[0.18em] leading-none tracking-tight">{card.rank === 'T' ? '10' : card.rank}</b>
      <span aria-hidden className="absolute right-[0.14em] bottom-[0.06em] text-[1.25em] leading-none">
        {SUIT_SYMBOLS[card.suit]}
      </span>
      <span className="sr-only">{card.suit}</span>
    </div>
  );
}
