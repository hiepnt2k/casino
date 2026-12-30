import type { Metadata } from 'next';
import { SlotMachine } from '@/components/slots/SlotMachine';

export const metadata: Metadata = {
  title: 'Slots',
  description: 'Five reels, ten lines, wilds and free spins that pay double.',
};

export default function SlotsPage() {
  return <SlotMachine />;
}
