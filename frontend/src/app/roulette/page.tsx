import type { Metadata } from 'next';
import { RouletteTable } from '@/components/roulette/RouletteTable';

export const metadata: Metadata = {
  title: 'Roulette',
  description: 'Single-zero roulette. Bet on numbers, splits, corners, dozens or colours.',
};

export default function RoulettePage() {
  return <RouletteTable />;
}
