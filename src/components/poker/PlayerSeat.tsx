import { formatMoney } from '@/lib/poker/format';
import type { Player } from '@/lib/poker/types';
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

interface Props {
  player: Player;
  role: string | null;
  isActive: boolean;
  showCards: boolean;
  isWinner: boolean;
  winAmount?: number;
  isThinking: boolean;
  isNit?: boolean;
  reverse?: boolean;
  betBelow?: boolean;
}

export function PlayerSeat({
  player,
  role,
  isActive,
  showCards,
  isWinner,
  winAmount = 0,
  isThinking,
  isNit = false,
  reverse = false,
  betBelow = false,
}: Props) {
  const busted = player.chips <= 0 && player.holeCards.length === 0 && player.isFolded;
  const faceUp = showCards || player.isHuman;
  const initial = player.name.slice(0, 1).toUpperCase();
  const hasFlags =
    (!isWinner && player.isAllIn && !player.isFolded) ||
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
        isWinner ? 'z-[4]' : '',
      ].join(' ')}
    >
      {isWinner && (
        <span
          aria-hidden
          className="pointer-events-none absolute -inset-x-3 -inset-y-2 -z-10 animate-seat-win rounded-[28px] border border-[#f0d78c]/80 bg-[radial-gradient(circle_at_50%_45%,rgba(240,215,140,0.34),rgba(240,215,140,0.08)_42%,transparent_72%)] shadow-[0_0_28px_rgba(228,195,106,0.4)]"
        />
      )}
      {player.holeCards.length > 0 && (
        <div
          className={`flex transition duration-300 ${player.isFolded ? 'translate-y-1 -rotate-6 grayscale' : ''} ${isWinner ? 'rounded-lg shadow-[0_0_18px_rgba(240,215,140,0.65)]' : ''}`}
        >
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
            'flex items-center gap-2 border pr-2 pl-1',
            isWinner
              ? 'rounded-2xl border-[#f0d78c] bg-[linear-gradient(180deg,rgba(72,56,20,0.97),rgba(24,18,8,0.97))] py-1.5 shadow-[0_0_0_1px_rgba(240,215,140,0.55),0_10px_24px_rgba(0,0,0,0.4)]'
              : 'rounded-full bg-[linear-gradient(180deg,rgba(28,32,40,0.94),rgba(14,16,22,0.94))] py-1 shadow-[0_8px_18px_rgba(0,0,0,0.35)]',
            !isWinner && player.isHuman ? 'border-[#e4c36a]/55' : '',
            !isWinner && !player.isHuman ? 'border-[rgba(255,244,214,0.12)]' : '',
            isActive ? 'animate-turn' : '',
          ].join(' ')}
        >
          <span className="relative">
            {isWinner && (
              <svg
                aria-hidden
                viewBox="0 0 18 12"
                className="absolute -top-3.5 left-1/2 z-[2] w-[18px] -translate-x-1/2 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]"
              >
                <path fill="#f0d78c" d="M1.2 9.2h15.6V11H1.2zM1.6 8.6 4.2 3.2l3.1 3.4L9 .8l1.7 5.8 3.1-3.4 2.6 5.4z" />
                <circle cx="4.1" cy="2.7" r="1" fill="#fff6d4" />
                <circle cx="9" cy="0.9" r="1" fill="#fff6d4" />
                <circle cx="13.9" cy="2.7" r="1" fill="#fff6d4" />
              </svg>
            )}
            <span
              className={`grid size-8 shrink-0 place-items-center overflow-hidden rounded-full text-[0.78rem] font-extrabold text-[#140e05] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] ${isWinner ? 'ring-2 ring-[#f0d78c] ring-offset-1 ring-offset-[#1a1408]' : ''} ${player.isHuman ? 'bg-[#c9a227]' : ''}`}
            >
              {player.isHuman ? initial : <BotAvatar name={player.name} />}
            </span>
          </span>
          <div className="min-w-0 text-left">
            <div className={`flex items-center gap-1 text-[0.78rem] leading-none font-bold ${isWinner ? 'text-[#f0d78c]' : 'text-[#f7f2e8]'}`}>
              <span className="max-w-[72px] truncate">{player.name}</span>
              {role === 'BTN' && (
                <span
                  title="Button"
                  className="grid h-[15px] min-w-[28px] shrink-0 place-items-center rounded-full border border-[#3a3226] bg-[radial-gradient(circle_at_32%_28%,#fffef8,#d9d0c0)] px-1 text-[0.48rem] font-black tracking-[0.06em] text-[#1c160f] shadow-[inset_0_1px_0_#fff,0_1px_0_#8a8072]"
                >
                  BTN
                </span>
              )}
              {isNit && (
                <span
                  title="Nit. The next time this player voluntarily puts chips in, they pay one big blind to every other player."
                  className="shrink-0 rounded-full bg-[#44403c] px-1 py-px text-[0.48rem] font-black tracking-[0.08em] text-[#f5f5f4]"
                >
                  NIT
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
            <div className={`mt-0.5 text-[0.72rem] font-semibold tabular-nums ${isWinner ? 'text-[#b6f3cb]' : 'text-[#e4c36a]'}`}>
              {formatMoney(player.chips)}
            </div>
            {isWinner && (
              <div className="mt-1 flex items-center gap-1">
                <span className="text-[0.56rem] font-black tracking-[0.14em] text-[#f0d78c]">WINNER</span>
                {winAmount > 0 && (
                  <span className="text-[0.68rem] leading-none font-extrabold text-[#86efac] tabular-nums">
                    +{formatMoney(winAmount)}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {hasFlags && (
          <div
            className={`absolute left-1/2 z-[3] flex -translate-x-1/2 gap-1 whitespace-nowrap ${betBelow ? '-top-2' : '-bottom-2'}`}
          >
            {player.isAllIn && !player.isFolded && !isWinner && (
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

        {player.betThisStreet > 0 && !isWinner && (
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
