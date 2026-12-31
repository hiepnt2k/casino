import type { ReactNode } from 'react';
import { HomeHeader } from './HomeHeader';

/** A wide page with the header, for everything about the player that is not a game. */
export function SitePage({ children }: { children: ReactNode }) {
  return (
    <main className="relative h-dvh overflow-hidden bg-[#090b10] text-[#f6f1e7]">
      <div aria-hidden className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: 'url(/casino-bg.jpg)' }} />
      <div aria-hidden className="absolute inset-0 bg-[rgba(9,11,16,0.72)]" />
      <div className="relative z-10 h-full overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <HomeHeader />
        <div className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:py-10">{children}</div>
      </div>
    </main>
  );
}
