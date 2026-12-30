import type { Metadata } from 'next';
import { BaccaratTable } from '@/components/baccarat/BaccaratTable';

export const metadata: Metadata = {
  title: 'Baccarat',
  description: 'Punto banco baccarat with no commission. Bet on Player, Banker, Tie or a pair.',
};

export default function BaccaratPage() {
  return <BaccaratTable />;
}
