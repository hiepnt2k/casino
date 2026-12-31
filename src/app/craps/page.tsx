import type { Metadata } from 'next';
import { CrapsTable } from '@/components/craps/CrapsTable';

export const metadata: Metadata = {
  title: 'Craps',
  description: 'Craps with line, come, odds, place, field, hardway and one-roll bets.',
};

export default function CrapsPage() {
  return <CrapsTable />;
}
