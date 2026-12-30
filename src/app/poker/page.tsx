import type { Metadata } from 'next';
import { GameTable } from '@/components/poker/GameTable';

export const metadata: Metadata = {
  title: "Poker Arena — Texas Hold'em",
  description: 'High Roller No-Limit Hold’em. Start with 10,000 chips against eight AI bots.',
};

export default function PokerPage() {
  return <GameTable />;
}
