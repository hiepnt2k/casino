import type { Metadata } from 'next';
import { Profile } from '@/components/auth/Profile';
import { SitePage } from '@/components/SitePage';

export const metadata: Metadata = {
  title: 'Your profile',
};

export default function ProfilePage() {
  return (
    <SitePage>
      <Profile />
    </SitePage>
  );
}
