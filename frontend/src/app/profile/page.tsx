import type { Metadata } from 'next';
import { HomeHeader } from '@/components/HomeHeader';
import { Profile } from '@/components/auth/Profile';

export const metadata: Metadata = {
  title: 'Your profile',
};

export default function ProfilePage() {
  return (
    <main className="relative h-dvh overflow-hidden bg-[#090b10] text-[#f6f1e7]">
      <div aria-hidden className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: 'url(/casino-bg.jpg)' }} />
      <div aria-hidden className="absolute inset-0 bg-[rgba(9,11,16,0.72)]" />
      <div className="relative z-10 h-full overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <HomeHeader />
        <div className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:py-10">
          <Profile />
        </div>
      </div>
    </main>
  );
}
