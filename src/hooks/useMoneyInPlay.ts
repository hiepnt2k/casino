'use client';

import { useBlackjackStore } from '@/stores/blackjackStore';
import { isSeated, usePokerStore } from '@/stores/pokerStore';
import { useSlotsStore } from '@/stores/slotsStore';

/** The table where the player still has something riding, if any. */
export function useMoneyInPlay(): { href: string; name: string } | null {
  const poker = usePokerStore((s) => isSeated(s.game));
  const blackjack = useBlackjackStore((s) => s.game.phase !== 'betting' && s.game.phase !== 'settled');
  const slots = useSlotsStore((s) => s.game.spinning || s.game.freeLeft > 0);
  if (poker) return { href: '/poker', name: 'poker' };
  if (blackjack) return { href: '/blackjack', name: 'blackjack' };
  if (slots) return { href: '/slots', name: 'slots' };
  return null;
}
