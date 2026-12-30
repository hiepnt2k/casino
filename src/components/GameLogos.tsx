const SPADE =
  'M12 2C9 6 4 9 4 13.5A4.2 4.2 0 0 0 11 16.6C10.8 18.8 10 20.4 8.5 22h7c-1.5-1.6-2.3-3.2-2.5-5.4A4.2 4.2 0 0 0 20 13.5C20 9 15 6 12 2z';
const HEART = 'M12 21C6 16 3 12.5 3 8.8A4.8 4.8 0 0 1 12 6.4 4.8 4.8 0 0 1 21 8.8C21 12.5 18 16 12 21z';

const RED = '#c81e3a';
const INK = '#1c1915';

interface CardProps {
  rank: string;
  suit: string;
  color: string;
  /** Centre of the card and its tilt. */
  transform: string;
}

function Card({ rank, suit, color, transform }: CardProps) {
  return (
    <g transform={transform}>
      <rect x="-15" y="-20.5" width="31" height="43" rx="4.5" fill="#000" opacity="0.35" />
      <rect x="-15.5" y="-21.5" width="31" height="43" rx="4.5" fill="#fffaf0" stroke="#cdbb95" strokeWidth="0.8" />
      <text x="-12" y="-7.5" fill={color} fontSize="15" fontWeight="800">
        {rank}
      </text>
      <path d={suit} fill={color} transform="translate(-12.6 -5.5) scale(0.5)" />
      <path d={suit} fill={color} transform="translate(-3.5 1) scale(0.72)" />
    </g>
  );
}

/** A pair of aces behind a casino chip. */
export function PokerLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden>
      <Card rank="A" suit={HEART} color={RED} transform="translate(27 31) rotate(-14)" />
      <Card rank="A" suit={SPADE} color={INK} transform="translate(51 31) rotate(12)" />
      <circle cx="40" cy="57.5" r="20" fill="#000" opacity="0.35" />
      <circle cx="40" cy="56" r="20" fill="#b3262e" />
      <circle cx="40" cy="56" r="16.8" fill="none" stroke="#f7f0e0" strokeWidth="6.4" strokeDasharray="8.8 8.8" />
      <circle cx="40" cy="56" r="13.2" fill="#8c1b23" stroke="#e4c36a" strokeWidth="1.4" />
      <path d={SPADE} fill="#f0d78c" transform="translate(30.4 46.2) scale(0.8)" />
    </svg>
  );
}

/** An ace and a jack: the hand the game is named after. */
export function BlackjackLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden>
      <Card rank="A" suit={SPADE} color={INK} transform="translate(26 36) rotate(-12) scale(1.15)" />
      <Card rank="J" suit={HEART} color={RED} transform="translate(48 36) rotate(9) scale(1.15)" />
      <circle cx="59" cy="61.5" r="16" fill="#000" opacity="0.35" />
      <circle cx="59" cy="60" r="16" fill="#e4c36a" />
      <circle cx="59" cy="60" r="13" fill="#0d6a3e" stroke="#8a6a1c" strokeWidth="0.8" />
      <text x="59" y="65.6" textAnchor="middle" fill="#f0d78c" fontSize="16" fontWeight="800">
        21
      </text>
    </svg>
  );
}
