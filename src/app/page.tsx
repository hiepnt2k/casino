import type { Metadata } from 'next';
import { GameList, HomeBalance } from '@/components/GameList';

export const metadata: Metadata = {
  title: { absolute: 'Casino' },
  description: 'Choose a game to play.',
};

export default function HomePage() {
  return (
    <main className="relative flex h-dvh flex-col overflow-hidden bg-[#090b10] px-4 sm:px-6 text-[#f6f1e7]">
      <div
        aria-hidden
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: 'url(/casino-bg.jpg)' }}
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_50%_30%,rgba(9,11,16,0.2),rgba(9,11,16,0.78)),linear-gradient(180deg,rgba(9,11,16,0.55),rgba(9,11,16,0.42)_40%,rgba(9,11,16,0.8))]"
      />
      <header className="relative z-10 flex shrink-0 justify-end pt-3 pb-1 sm:pt-4">
        <HomeBalance />
      </header>
      <div className="relative z-10 m-auto min-h-0 w-full max-w-3xl overflow-y-auto py-4 xl:max-w-6xl">
        <p className="text-[0.72rem] font-bold tracking-[0.16em] text-[#a89b86] uppercase">Casino</p>
        <h1 className="mt-2 font-display text-5xl leading-none font-bold text-[#f0d78c]">Choose a game</h1>
        <GameList />
      </div>
    </main>
  );
}
