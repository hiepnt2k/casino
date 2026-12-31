import type { Metadata } from 'next';
import { BingoTable } from '@/components/bingo/BingoTable';

export const metadata: Metadata = {
  title: 'Bingo',
  description: '75-ball bingo with one to four cards and prizes from one line to five.',
};

export default function BingoPage() {
  return <BingoTable />;
}
