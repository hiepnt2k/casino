'use client';

import { useBaccaratStore } from '@/stores/baccaratStore';
import { useBingoStore } from '@/stores/bingoStore';
import { useBlackjackStore } from '@/stores/blackjackStore';
import { isSeated, usePokerStore } from '@/stores/pokerStore';
import { useCrapsStore } from '@/stores/crapsStore';
import { useRouletteStore } from '@/stores/rouletteStore';
import { useSlotsStore } from '@/stores/slotsStore';

/** The table where the player still has something riding, if any. */
export function useMoneyInPlay(): { href: string; name: string } | null {
  const poker = usePokerStore((s) => isSeated(s.game));
  const blackjack = useBlackjackStore((s) => s.game.phase !== 'betting' && s.game.phase !== 'settled');
  const baccarat = useBaccaratStore((s) => s.game.phase === 'dealing');
  const roulette = useRouletteStore((s) => s.game.phase === 'spinning');
  // Craps bets are paid for up front and can ride for many rolls.
  const craps = useCrapsStore((s) => Object.keys(s.game.bets).length > 0);
  const bingo = useBingoStore((s) => s.game.phase === 'drawing');
  const slots = useSlotsStore((s) => s.game.spinning || s.game.freeLeft > 0);
  if (poker) return { href: '/poker', name: 'poker' };
  if (blackjack) return { href: '/blackjack', name: 'blackjack' };
  if (baccarat) return { href: '/baccarat', name: 'baccarat' };
  if (roulette) return { href: '/roulette', name: 'roulette' };
  if (craps) return { href: '/craps', name: 'craps' };
  if (bingo) return { href: '/bingo', name: 'bingo' };
  if (slots) return { href: '/slots', name: 'slots' };
  return null;
}
