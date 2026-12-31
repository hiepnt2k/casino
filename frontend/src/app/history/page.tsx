import type { Metadata } from 'next';
import { History } from '@/components/History';
import { SitePage } from '@/components/SitePage';

export const metadata: Metadata = {
  title: 'Transactions',
};

export default function HistoryPage() {
  return (
    <SitePage>
      <History />
    </SitePage>
  );
}
