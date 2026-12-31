import type { Metadata } from 'next';
import { SitePage } from '@/components/SitePage';
import { Stats } from '@/components/stats/Stats';

export const metadata: Metadata = {
  title: 'Statistics',
};

export default function StatsPage() {
  return (
    <SitePage>
      <Stats />
    </SitePage>
  );
}
