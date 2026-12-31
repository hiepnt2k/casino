import type { Metadata } from 'next';
import { AccountMenu } from '@/components/auth/AccountMenu';
import { GameList, HomeBalance } from '@/components/GameList';

export const metadata: Metadata = {
  title: { absolute: 'Casino' },
  description: 'Choose a game to play.',
};

export default function HomePage() {
  return (
    <main className="relative h-dvh overflow-hidden bg-[#090b10] text-[#f6f1e7]">
      <div
        aria-hidden
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: 'url(/casino-bg.jpg)' }}
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_50%_30%,rgba(9,11,16,0.2),rgba(9,11,16,0.78)),linear-gradient(180deg,rgba(9,11,16,0.55),rgba(9,11,16,0.42)_40%,rgba(9,11,16,0.8))]"
      />
      {/* The whole page scrolls as one when the screen is too short, without a scrollbar over the picture. */}
      <div className="relative z-10 h-full overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex min-h-full flex-col px-4 sm:px-6">
          {/* On short, wide enough screens the balance shares the title's row. */}
          <header className="flex shrink-0 items-center justify-end gap-3 pt-3 pb-1 sm:pt-4 [@media(max-height:600px)_and_(min-width:480px)]:-mb-12">
            <HomeBalance />
            <AccountMenu />
          </header>
          <div className="m-auto w-full max-w-4xl py-4">
            <p className="text-[0.72rem] font-bold tracking-[0.16em] text-[#a89b86] uppercase">Casino</p>
            <h1 className="mt-2 font-display text-5xl leading-none font-bold text-[#f0d78c]">Choose a game</h1>
            <GameList />
          </div>
        </div>
      </div>
    </main>
  );
}
