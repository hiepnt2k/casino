import { formatMoney } from '@/lib/poker/format';
import type { Player } from '@/lib/poker/types';
import { CardView } from './CardView';

const AVATAR_COLORS = [
  '#c9a227',
  '#3b82f6',
  '#ef4444',
  '#a855f7',
  '#14b8a6',
  '#f97316',
  '#22c55e',
  '#e879f9',
  '#38bdf8',
];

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

interface Props {
  player: Player;
  role: string | null;
  isActive: boolean;
  showCards: boolean;
  isWinner: boolean;
  isThinking: boolean;
  reverse?: boolean;
  betBelow?: boolean;
}

export function PlayerSeat({
  player,
  role,
  isActive,
  showCards,
  isWinner,
  isThinking,
  reverse = false,
  betBelow = false,
}: Props) {
  const busted = player.chips <= 0 && player.holeCards.length === 0 && player.isFolded;
  const faceUp = showCards || player.isHuman;
  const initial = player.name.slice(0, 1).toUpperCase();
  const hasFlags =
    isWinner ||
    (player.isAllIn && !player.isFolded) ||
    player.isFolded ||
    isThinking ||
    (isActive && player.isHuman && !player.isFolded);

  return (
    <div
      className={[
        'seat relative flex w-max max-w-[230px] items-center gap-1.5 transition duration-300',
        reverse ? 'flex-row-reverse' : 'flex-row',
        player.isFolded ? 'opacity-50' : '',
        busted ? 'opacity-30 grayscale' : '',
      ].join(' ')}
    >
      {player.holeCards.length > 0 && (
        <div className={`flex transition duration-300 ${player.isFolded ? 'translate-y-1 -rotate-6 grayscale' : ''}`}>
          {player.holeCards.map((card, i) => (
            <div key={`${card.rank}${card.suit}-${faceUp ? 'up' : 'down'}`} className={i === 0 ? 'relative' : 'relative z-[1] -ml-3'}>
              <CardView card={card} faceDown={!faceUp} tiny delay={i * 90} />
            </div>
          ))}
        </div>
      )}

      <div className="relative">
        <div
          className={[
            'flex items-center gap-2 rounded-full border bg-[linear-gradient(180deg,rgba(28,32,40,0.94),rgba(14,16,22,0.94))] py-1 pr-2 pl-1 shadow-[0_8px_18px_rgba(0,0,0,0.35)]',
            player.isHuman ? 'border-[#e4c36a]/55' : 'border-[rgba(255,244,214,0.12)]',
            isActive ? 'animate-turn' : '',
            isWinner ? 'border-[#86efac] shadow-[0_0_22px_rgba(74,222,128,0.28)]' : '',
          ].join(' ')}
        >
          <span
            className="grid size-7 shrink-0 place-items-center rounded-full text-[0.78rem] font-extrabold text-[#140e05] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]"
            style={{ background: AVATAR_COLORS[player.id % AVATAR_COLORS.length] }}
          >
            {initial}
          </span>
          <div className="min-w-0 text-left">
            <div className="flex items-center gap-1 text-[0.78rem] leading-none font-bold text-[#f7f2e8]">
              <span className="max-w-[72px] truncate">{player.name}</span>
              {role === 'BTN' && (
                <span
                  title="Button"
                  className="grid h-[15px] min-w-[28px] shrink-0 place-items-center rounded-full border border-[#3a3226] bg-[radial-gradient(circle_at_32%_28%,#fffef8,#d9d0c0)] px-1 text-[0.48rem] font-black tracking-[0.06em] text-[#1c160f] shadow-[inset_0_1px_0_#fff,0_1px_0_#8a8072]"
                >
                  BTN
                </span>
              )}
              {role && role !== 'BTN' && (
                <span
                  title={ROLE_TITLES[role] ?? role}
                  className={`shrink-0 rounded-full px-1 py-px text-[0.52rem] font-extrabold tracking-wide ${
                    role === 'BB'
                      ? 'bg-[#e4c36a] text-[#1a1408]'
                      : role === 'SB'
                        ? 'bg-[#bfdbfe] text-[#1e3a8a]'
                        : 'bg-white/10 text-[#d7ccb8]'
                  }`}
                >
                  {role}
                </span>
              )}
            </div>
            <div className="mt-0.5 text-[0.72rem] font-semibold text-[#e4c36a] tabular-nums">
              {formatMoney(player.chips)}
            </div>
          </div>
        </div>

        {hasFlags && (
          <div
            className={`absolute left-1/2 z-[3] flex -translate-x-1/2 gap-1 whitespace-nowrap ${betBelow ? '-top-2' : '-bottom-2'}`}
          >
            {isWinner && (
              <span className="rounded-full bg-[#d8f5e4] px-1.5 py-0.5 text-[0.58rem] font-extrabold tracking-wide text-[#14532d]">
                WIN
              </span>
            )}
            {player.isAllIn && !player.isFolded && (
              <span className="rounded-full bg-[#fecaca] px-1.5 py-0.5 text-[0.58rem] font-extrabold tracking-wide text-[#7f1d1d]">
                ALL-IN
              </span>
            )}
            {player.isFolded && (
              <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[0.58rem] font-extrabold tracking-wide text-[#d6d3cd]">
                FOLD
              </span>
            )}
            {isThinking && (
              <span className="animate-think rounded-full bg-[#e4c36a]/15 px-1.5 py-0.5 text-[0.58rem] font-extrabold tracking-wide text-[#f0d78c]">
                Thinking
              </span>
            )}
            {isActive && player.isHuman && !player.isFolded && (
              <span className="rounded-full bg-[#e4c36a] px-1.5 py-0.5 text-[0.58rem] font-extrabold tracking-wide text-[#1a1408]">
                Your turn
              </span>
            )}
          </div>
        )}

        {player.betThisStreet > 0 && (
          <div
            key={player.betThisStreet}
            className={`absolute left-1/2 z-[3] inline-flex animate-chip items-center gap-1.5 rounded-full border border-[#e4c36a]/35 bg-[rgba(8,10,12,0.82)] py-0.5 pr-2 pl-1 text-[0.72rem] font-bold text-[#f7f2e8] tabular-nums ${betBelow ? 'top-[calc(100%+8px)]' : 'bottom-[calc(100%+6px)]'}`}
          >
            <span
              aria-hidden
              className="size-3.5 rounded-full border-[1.5px] border-[#f4f1ea] bg-[radial-gradient(circle_at_50%_50%,transparent_0_3px,#1a1408_3.5px_4.5px,transparent_5px),repeating-conic-gradient(#f4f1ea_0_18deg,#c81e3a_0_36deg)]"
            />
            {formatMoney(player.betThisStreet)}
          </div>
        )}
      </div>
    </div>
  );
}
