import { formatChips, formatPlace } from '@/lib/poker/format';
import type { Player, TableAction } from '@/lib/poker/types';
import { BotAvatar } from '../BotAvatar';
import { PhoneCard } from './PhoneCard';

/** The only positions worth the space here. Bets on the table show the rest. */
const BADGES: Record<string, { text: string; tone: string }> = {
  BTN: { text: 'D', tone: 'bg-[#fffaf0] text-[#1c160f]' },
  SB: { text: 'SB', tone: 'bg-[#bfdbfe] text-[#1e3a8a]' },
  BB: { text: 'BB', tone: 'bg-[#e4c36a] text-[#1a1408]' },
};

const ACTIONS: Record<TableAction['kind'], { text: string; tone: string }> = {
  fold: { text: 'Fold', tone: 'text-[#a8a29e]' },
  check: { text: 'Check', tone: 'text-[#a7d8f5]' },
  call: { text: 'Call', tone: 'text-[#a7d8f5]' },
  bet: { text: 'Bet', tone: 'text-[#ffb86b]' },
  raise: { text: 'Raise', tone: 'text-[#ffb86b]' },
};

interface Props {
  player: Player;
  place?: number;
  role: string | null;
  isActive: boolean;
  showCards: boolean;
  /** Chips won this hand, when this player won. */
  won?: number;
  isNit: boolean;
  lastAction: TableAction['kind'] | null;
  /** Which edge of the table the seat is on. Cards and badges face the middle. */
  side: 'left' | 'right';
}

export function PhoneSeat({ player, place, role, isActive, showCards, won, isNit, lastAction, side }: Props) {
  const dealt = player.holeCards.length > 0;
  const out = player.chips <= 0 && !dealt;
  const badge = role ? BADGES[role] : undefined;
  const live = dealt && !player.isFolded;
  /** Badges would sit on the ranks of an open hand. */
  const open = live && showCards;

  let line = { text: player.name, tone: 'text-[#f7f2e8]' };
  if (won !== undefined) line = { text: `+${formatChips(won)}`, tone: 'text-[#86efac]' };
  else if (live && player.isAllIn) line = { text: 'All-in', tone: 'text-[#fca5a5]' };
  else if (live && lastAction) line = ACTIONS[lastAction];

  return (
    <div
      className={`phone-seat relative flex w-[5em] flex-col items-center ${out ? 'brightness-[0.4] grayscale' : dealt && player.isFolded ? 'brightness-[0.45]' : ''}`}
    >
      <div className="relative">
        {live && !showCards && (
          <div
            className={`absolute top-[0.35em] flex [--card:1.45em] ${side === 'left' ? 'left-[2.15em] rotate-[8deg]' : 'right-[2.15em] -rotate-[8deg]'}`}
          >
            <PhoneCard card={player.holeCards[0]} faceDown />
            <div className="-ml-[0.8em]">
              <PhoneCard card={player.holeCards[1]} faceDown delay={90} />
            </div>
          </div>
        )}
        <div
          className={`relative size-[2.9em] overflow-hidden rounded-full ring-2 [&_svg]:size-full ${isActive ? 'animate-turn ring-[#f0d78c]' : won !== undefined ? 'ring-[#86efac]' : 'ring-[#0b0e13]'}`}
        >
          <BotAvatar name={player.name} />
        </div>
        {open && (
          <div className="absolute top-[-0.45em] left-1/2 flex -translate-x-1/2 gap-[0.12em] [--card:1.95em]">
            {player.holeCards.map((card, i) => (
              <PhoneCard key={`${card.rank}${card.suit}`} card={card} delay={i * 90} />
            ))}
          </div>
        )}
        {badge && !open && (
          <Badge tone={badge.tone} className={`top-[-0.3em] ${side === 'left' ? 'left-[-0.6em]' : 'right-[-0.6em]'}`}>
            {badge.text}
          </Badge>
        )}
        {isNit && !open && (
          <Badge
            tone="bg-[#f5f5f4] text-[#44403c]"
            className={`top-[1.5em] ${side === 'left' ? 'left-[-0.9em]' : 'right-[-0.9em]'}`}
          >
            NIT
          </Badge>
        )}
      </div>
      <div
        className={`relative -mt-[0.55em] w-full rounded-[0.55em] border bg-[#12161d] py-[0.18em] text-center leading-[1.15] ${isActive ? 'border-[#f0d78c]' : won !== undefined ? 'border-[#86efac]' : 'border-white/15'}`}
      >
        <span className={`block truncate px-[0.2em] text-[0.8em] font-bold ${line.tone}`}>{line.text}</span>
        <span className="block text-[0.92em] font-extrabold text-[#e4c36a] tabular-nums">
          {out && place ? formatPlace(place) : formatChips(player.chips)}
        </span>
      </div>
    </div>
  );
}

function Badge({ tone, className, children }: { tone: string; className: string; children: string }) {
  return (
    <span
      className={`absolute z-[1] rounded-full px-[0.4em] py-[0.1em] text-[0.68em] leading-[1.3] font-extrabold shadow-[0_1px_3px_rgba(0,0,0,0.5)] ${className} ${tone}`}
    >
      {children}
    </span>
  );
}

interface HeroProps {
  player: Player;
  place?: number;
  role: string | null;
  isActive: boolean;
  won?: number;
  isNit: boolean;
  handName?: string;
}

/** The human's own seat: the cards are the biggest thing on the table. */
export function PhoneHero({ player, place, role, isActive, won, isNit, handName }: HeroProps) {
  const dealt = player.holeCards.length > 0;
  const out = player.chips <= 0 && !dealt;
  const badge = role ? BADGES[role] : undefined;

  let tag: { text: string; tone: string } | null = null;
  if (won !== undefined) tag = { text: `+${formatChips(won)}`, tone: 'text-[#86efac]' };
  else if (out && place) tag = { text: formatPlace(place), tone: 'text-[#d6d3cd]' };
  else if (dealt && player.isFolded) tag = { text: 'Folded', tone: 'text-[#a8a29e]' };
  else if (player.isAllIn) tag = { text: 'All-in', tone: 'text-[#fca5a5]' };
  else if (handName) tag = { text: handName, tone: 'text-[#f0d78c]' };

  return (
    <div className={`phone-hero flex flex-col items-center ${out ? 'brightness-50 grayscale' : ''}`}>
      {dealt && (
        <div className={`flex gap-1 ${player.isFolded ? 'brightness-50' : ''}`}>
          {player.holeCards.map((card, i) => (
            <PhoneCard key={`${card.rank}${card.suit}`} card={card} delay={i * 90} />
          ))}
        </div>
      )}
      <div
        className={`relative flex items-center gap-[0.5em] rounded-full border bg-[#12161d] px-[0.9em] py-[0.25em] whitespace-nowrap ${dealt ? '-mt-[0.1em]' : ''} ${isActive ? 'animate-turn border-[#f0d78c]' : won !== undefined ? 'border-[#86efac]' : 'border-[#e4c36a]/50'}`}
      >
        <span className="text-[0.95em] font-bold">You</span>
        <span className="font-extrabold text-[#e4c36a] tabular-nums">{formatChips(player.chips)}</span>
        {tag && <span className={`border-l border-white/20 pl-[0.5em] text-[0.88em] font-bold ${tag.tone}`}>{tag.text}</span>}
        {badge && (
          <Badge tone={badge.tone} className="top-[-0.7em] left-[-0.3em]">
            {badge.text}
          </Badge>
        )}
        {isNit && (
          <Badge tone="bg-[#f5f5f4] text-[#44403c]" className="top-[-0.7em] right-[-0.3em]">
            NIT
          </Badge>
        )}
      </div>
    </div>
  );
}
