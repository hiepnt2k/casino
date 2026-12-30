import { formatChips, formatPlace } from '@/lib/poker/format';
import type { Player, TableAction } from '@/lib/poker/types';
import { BotAvatar } from './BotAvatar';
import { CardView } from './CardView';

const ROLE_TITLES: Record<string, string> = {
  BTN: 'Button',
  SB: 'Small blind',
  BB: 'Big blind',
  UTG: 'Under the gun',
  'UTG+1': 'Under the gun +1',
  MP: 'Middle position',
  LJ: 'Lojack',
  HJ: 'Hijack',
  CO: 'Cutoff',
};

const ROLE_TONES: Record<string, string> = {
  BTN: 'bg-[#fffaf0] text-[#1c160f]',
  SB: 'bg-[#bfdbfe] text-[#1e3a8a]',
  BB: 'bg-[#e4c36a] text-[#1a1408]',
};

const ACTION_LABELS: Record<TableAction['kind'], string> = {
  fold: 'Fold',
  check: 'Check',
  call: 'Call',
  bet: 'Bet',
  raise: 'Raise',
};

interface Props {
  player: Player;
  /** Finishing place, once out. */
  place?: number;
  role: string | null;
  isActive: boolean;
  showCards: boolean;
  isWinner: boolean;
  winAmount: number;
  isNit: boolean;
  /** What this player last did on the current street. */
  lastAction: TableAction['kind'] | null;
  /** Best hand the human holds right now. */
  handName?: string;
}

export function PlayerSeat({
  player,
  place,
  role,
  isActive,
  showCards,
  isWinner,
  winAmount,
  isNit,
  lastAction,
  handName,
}: Props) {
  const human = player.isHuman;
  const dealt = player.holeCards.length > 0;
  const busted = player.chips <= 0 && !dealt;

  let status: { text: string; tone: string } | null = null;
  if (isWinner) status = { text: `+${formatChips(winAmount)}`, tone: 'bg-[#86efac] text-[#0b2a17]' };
  else if (busted) status = { text: place ? formatPlace(place) : 'Out', tone: 'bg-[#2b2f38] text-[#d6d3cd]' };
  else if (player.isFolded && dealt) status = { text: 'Fold', tone: 'bg-[#2b2f38] text-[#d6d3cd]' };
  else if (player.isAllIn) status = { text: 'All-in', tone: 'bg-[#fecaca] text-[#7f1d1d]' };
  else if (human && isActive) status = { text: 'Your turn', tone: 'bg-[#f0d78c] text-[#1a1408]' };
  else if (lastAction) status = { text: ACTION_LABELS[lastAction], tone: 'bg-[#33435a] text-white' };

  return (
    <div className={`seat relative flex w-max flex-col items-center ${human ? 'pt-[74px]' : 'pt-[42px]'} ${busted ? 'opacity-40 grayscale' : ''}`}>
      {/* Folded opponents muck their cards; the human keeps seeing theirs, dimmed. */}
      {dealt && (human || !player.isFolded) && (
        <div className={`absolute top-0 left-1/2 flex -translate-x-1/2 ${player.isFolded ? 'brightness-50' : ''}`}>
          {player.holeCards.map((card, i) => (
            <div
              key={`${card.rank}${card.suit}-${showCards ? 'up' : 'down'}`}
              className={`${human ? '[zoom:0.9]' : ''} ${i === 0 ? '' : human ? '-ml-4' : '-ml-2'}`}
            >
              <CardView card={card} faceDown={!showCards} tiny={!human} delay={i * 90} />
            </div>
          ))}
        </div>
      )}

      <div
        className={[
          'relative z-[1] flex items-center gap-2 rounded-full border bg-[linear-gradient(180deg,#1f242d,#0f1218)] py-1 pr-3.5 pl-1 shadow-[0_6px_14px_rgba(0,0,0,0.4)]',
          isWinner ? 'border-[#86efac]' : human ? 'border-[#e4c36a]/60' : 'border-white/15',
          isActive ? 'animate-turn' : '',
        ].join(' ')}
      >
        <span
          className={`grid size-8 shrink-0 place-items-center overflow-hidden rounded-full text-sm font-extrabold text-[#140e05] ${human ? 'bg-[#e4c36a]' : ''} ${player.isFolded ? 'opacity-50' : ''}`}
        >
          {human ? 'Y' : <BotAvatar name={player.name} />}
        </span>
        <span className={`min-w-[56px] text-left leading-tight ${player.isFolded ? 'opacity-55' : ''}`}>
          <span className="block text-[0.78rem] font-bold text-[#f7f2e8]">{player.name}</span>
          <span className="block text-[0.8rem] font-bold text-[#e4c36a] tabular-nums">{formatChips(player.chips)}</span>
        </span>

        {role && (
          <span
            title={ROLE_TITLES[role] ?? role}
            className={`absolute -top-2 -left-1.5 rounded-full px-1.5 py-px text-[0.62rem] font-extrabold shadow-[0_1px_3px_rgba(0,0,0,0.5)] ${ROLE_TONES[role] ?? 'bg-[#2b2f38] text-[#d7ccb8]'}`}
          >
            {role}
          </span>
        )}
        {isNit && (
          <span
            title="Nit. The next time this player voluntarily puts chips in, they pay one big blind to every other player."
            className="absolute -top-3 -right-1 rounded-full bg-[#f5f5f4] px-1.5 py-px text-[0.62rem] font-extrabold text-[#44403c] shadow-[0_1px_3px_rgba(0,0,0,0.5)]"
          >
            NIT
          </span>
        )}
        {status && (
          <span
            key={status.text}
            className={`absolute top-[calc(100%-3px)] left-1/2 -translate-x-1/2 rounded-full px-2 py-px text-[0.68rem] font-extrabold whitespace-nowrap tabular-nums shadow-[0_1px_3px_rgba(0,0,0,0.5)] ${status.tone}`}
          >
            {status.text}
          </span>
        )}
      </div>

      {handName && (
        <span className="absolute bottom-[calc(100%+4px)] left-1/2 -translate-x-1/2 rounded-full bg-black/50 px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-[#f0d78c]">
          {handName}
        </span>
      )}
    </div>
  );
}
