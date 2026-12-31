export const SPADE =
  'M12 2C9 6 4 9 4 13.5A4.2 4.2 0 0 0 11 16.6C10.8 18.8 10 20.4 8.5 22h7c-1.5-1.6-2.3-3.2-2.5-5.4A4.2 4.2 0 0 0 20 13.5C20 9 15 6 12 2z';
export const HEART = 'M12 21C6 16 3 12.5 3 8.8A4.8 4.8 0 0 1 12 6.4 4.8 4.8 0 0 1 21 8.8C21 12.5 18 16 12 21z';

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

/** A natural nine: a nine and a king, with the winning total on a chip. */
export function BaccaratLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden>
      <Card rank="9" suit={HEART} color={RED} transform="translate(26 36) rotate(-12) scale(1.15)" />
      <Card rank="K" suit={SPADE} color={INK} transform="translate(48 36) rotate(9) scale(1.15)" />
      <circle cx="59" cy="61.5" r="16" fill="#000" opacity="0.35" />
      <circle cx="59" cy="60" r="16" fill="#e4c36a" />
      <path d="M59 47a13 13 0 0 0 0 26z" fill="#1d4f9c" />
      <path d="M59 47a13 13 0 0 1 0 26z" fill="#a32834" />
      <text x="59" y="66" textAnchor="middle" fill="#fffaf0" fontSize="17" fontWeight="800">
        9
      </text>
    </svg>
  );
}

/** A small roulette wheel with the ball in a red pocket. */
export function RouletteLogo({ className }: { className?: string }) {
  const ring = 2 * Math.PI * 24;
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden>
      <circle cx="40" cy="42" r="35" fill="#000" opacity="0.35" />
      <circle cx="40" cy="40" r="35" fill="#6b4125" stroke="#e4c36a" strokeWidth="2" />
      <circle cx="40" cy="40" r="24" fill="none" stroke="#17181d" strokeWidth="13" />
      <circle cx="40" cy="40" r="24" fill="none" stroke="#c81e3a" strokeWidth="13" strokeDasharray={ring / 16} />
      <path d="M40 40m-6-29.900a30.500 30.500 0 0 1 12 0l-2.600 12.700a17.500 17.500 0 0 0-6.800 0z" fill="#12834a" />
      <circle cx="40" cy="40" r="30.5" fill="none" stroke="#e4c36a" strokeWidth="1.2" />
      <circle cx="40" cy="40" r="17.5" fill="#7d4e2d" stroke="#e4c36a" strokeWidth="1.5" />
      <path d="M40 28v24M28 40h24" stroke="#f0d78c" strokeWidth="3" strokeLinecap="round" />
      <circle cx="40" cy="40" r="5" fill="#f0d78c" />
      <circle cx="57" cy="23" r="4.6" fill="#fffaf0" stroke="#8d8f98" strokeWidth="0.6" />
    </svg>
  );
}

/** Two red dice showing six and five. */
export function CrapsLogo({ className }: { className?: string }) {
  const six = [-9, 0, 9].flatMap((y) => [[-8, y], [8, y]]);
  const five = [[-9, -9], [9, -9], [0, 0], [-9, 9], [9, 9]];
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden>
      {[
        { turn: 'translate(29 32) rotate(-14)', pips: six },
        { turn: 'translate(51 51) rotate(12)', pips: five },
      ].map(({ turn, pips }) => (
        <g key={turn} transform={turn}>
          <rect x="-18" y="-17" width="38" height="38" rx="7" fill="#000" opacity="0.35" />
          <rect x="-19" y="-19" width="38" height="38" rx="7" fill="#c3202e" stroke="#f0a7a0" strokeWidth="1.2" />
          {pips.map(([x, y]) => (
            <circle key={`${x},${y}`} cx={x} cy={y} r="3.6" fill="#fffaf0" />
          ))}
        </g>
      ))}
    </svg>
  );
}

/** A bingo card with a ball in front. */
export function BingoLogo({ className }: { className?: string }) {
  const columns = ['#2166d1', '#d3242f', '#7d3bc9', '#15924a', '#e88a12'];
  const dabs = [0, 6, 7, 13, 18, 24, 16];
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden>
      <g transform="rotate(-8 36 38)">
        <rect x="10" y="8" width="50" height="60" rx="5" fill="#f3ead6" stroke="#e4c36a" strokeWidth="1.5" />
        {columns.map((fill, c) => (
          <rect key={fill} x={13 + c * 9} y="11" width="8" height="9" rx="1.5" fill={fill} />
        ))}
        {Array.from({ length: 25 }, (_, cell) => (
          <g key={cell} transform={`translate(${13 + (cell % 5) * 9} ${22 + Math.floor(cell / 5) * 8.7})`}>
            <rect width="8" height="7.7" rx="1" fill="#fffdf6" stroke="#d8cbae" strokeWidth="0.5" />
            {dabs.includes(cell) && <circle cx="4" cy="3.85" r="3" fill="#c81e6e" />}
          </g>
        ))}
      </g>
      <circle cx="58" cy="57" r="17" fill="#c81e3a" stroke="#ff9d93" strokeWidth="1.2" />
      <path d="M46 50a14 14 0 0 1 9-7" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.6" />
      <circle cx="58" cy="57" r="10.5" fill="#fffaf0" />
      <path d="M54.5 51.5h4.3a3 3 0 0 1 0.9 5.6a3.2 3.2 0 0 1-0.7 5.9h-4.5zM54.5 57h4" fill="none" stroke="#1a1408" strokeWidth="2.4" strokeLinejoin="round" />
    </svg>
  );
}

/** A slot machine showing three sevens. */
export function SlotsLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden>
      <path d="M68 47V25" stroke="#cdbb95" strokeWidth="4" strokeLinecap="round" />
      <circle cx="68" cy="22" r="6" fill="#c81e3a" stroke="#f7f0e0" strokeWidth="1" />
      <path d="M14 26a22 18 0 0 1 44 0z" fill="#e4c36a" />
      <rect x="8" y="23" width="56" height="47" rx="7" fill="#8c1b23" stroke="#e4c36a" strokeWidth="2" />
      <rect x="13" y="31" width="46" height="23" rx="3" fill="#fffaf0" stroke="#e4c36a" strokeWidth="1.5" />
      <path d="M28.3 31v23M43.7 31v23" stroke="#cdbb95" strokeWidth="1.2" />
      {[20.7, 36, 51.3].map((x) => (
        <path key={x} d="M-5-7.500H5v3.500C1.5-0.5 0.5 3 0.3 7.500H-3.500C-3 3-1.5-0.5 1-4H-5z" fill="#c81e3a" transform={`translate(${x} 42.5)`} />
      ))}
      <rect x="22" y="60" width="28" height="4.5" rx="2.2" fill="#1a1408" />
      <path d="M23 20h26" stroke="#8c1b23" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="0.1 6.4" />
    </svg>
  );
}
