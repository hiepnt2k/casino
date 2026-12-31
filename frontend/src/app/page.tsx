import type { Metadata } from 'next';
import { GameList } from '@/components/GameList';
import { HomeHeader } from '@/components/HomeHeader';
import { MusicButton } from '@/components/MusicButton';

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
        <div className="flex min-h-full flex-col">
          <HomeHeader />
          <div className="my-auto w-full px-4 py-6 sm:px-6 [@media(max-height:600px)]:py-3">
            <div className="mx-auto max-w-4xl">
              <div className="flex items-center justify-between gap-3">
                <h1 className="font-display text-5xl leading-none font-bold text-[#f0d78c] max-sm:text-4xl [@media(max-height:600px)]:text-4xl">Choose a game</h1>
                <MusicButton />
              </div>
              <GameList />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
