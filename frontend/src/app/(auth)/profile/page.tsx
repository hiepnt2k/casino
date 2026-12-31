import type { Metadata } from 'next';
import { Profile } from '@/components/auth/Profile';

export const metadata: Metadata = {
  title: 'Your profile',
};

export default function ProfilePage() {
  return <Profile />;
}
