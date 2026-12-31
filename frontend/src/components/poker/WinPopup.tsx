import { formatChips, formatMoney, formatPlace } from '@/lib/poker/format';
import type { Finish, GameState, Player } from '@/lib/poker/types';

interface Props {
  winners: GameState['winners'];
  players: Player[];
  /** A place worth announcing: the human's own, or the champion's. */
  finish?: Finish;
}

/** Result shown under the board, so the winning cards stay in view. */
export function WinPopup({ winners, players, finish }: Props) {
  if (winners.length === 0) return null;
  const [first] = winners;
  const finisher = players.find((p) => p.id === finish?.playerId);

  return (
    <div
      className="animate-status rounded-2xl bg-black/55 px-4 py-1.5 text-center"
      role="status"
      aria-live="polite"
    >
      <h2 className="m-0 font-display text-[1.7rem] leading-tight font-bold text-[#f0d78c] max-sm:text-[1.35rem]">
        {first.handName ?? 'Everyone folded'}
      </h2>
      {winners.map((winner) => (
        <p key={winner.playerId} className="m-0 text-sm leading-snug font-bold whitespace-nowrap text-[#f7f2e8]">
          {players.find((p) => p.id === winner.playerId)?.name}{' '}
          <strong className="text-[#a7f3c3] tabular-nums">+{formatChips(winner.amount)}</strong>
        </p>
      ))}
      {finish && (
        <p className="m-0 mt-1 border-t border-[#f0d78c]/30 pt-1 text-sm font-bold whitespace-nowrap text-[#f0d78c]">
          {finisher?.isHuman ? `You finished ${formatPlace(finish.place)}` : `${finisher?.name} wins`}: {formatMoney(finish.prize)}
        </p>
      )}
    </div>
  );
}
