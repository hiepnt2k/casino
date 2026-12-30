import type { Metadata } from 'next';
import Link from 'next/link';
import { BlackjackLogo, PokerLogo, SlotsLogo } from '@/components/GameLogos';

export const metadata: Metadata = {
  title: { absolute: 'Casino' },
  description: 'Choose a game to play.',
};

const games = [
  {
    href: '/poker',
    Logo: PokerLogo,
    name: 'Texas Hold’em',
    details: ['High Roller', '10,000 chips', 'Nit game', '9-max'],
  },
  {
    href: '/blackjack',
    Logo: BlackjackLogo,
    name: 'Blackjack',
    details: ['You vs the dealer', 'Split', 'Double', 'Insurance'],
  },
  {
    href: '/slots',
    Logo: SlotsLogo,
    name: 'Slots',
    details: ['5 reels', '10 lines', 'Wilds', 'Free spins'],
  },
];

export default function HomePage() {
  return (
    <main className="relative flex h-dvh items-center justify-center overflow-hidden bg-[#090b10] px-4 sm:px-6 text-[#f6f1e7]">
      <div
        aria-hidden
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: 'url(/casino-bg.jpg)' }}
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_50%_30%,rgba(9,11,16,0.2),rgba(9,11,16,0.78)),linear-gradient(180deg,rgba(9,11,16,0.55),rgba(9,11,16,0.42)_40%,rgba(9,11,16,0.8))]"
      />
      <div className="relative z-10 max-h-full w-full max-w-3xl overflow-y-auto py-4 xl:max-w-6xl">
        <p className="text-[0.72rem] font-bold tracking-[0.16em] text-[#a89b86] uppercase">Casino</p>
        <h1 className="mt-2 font-display text-5xl leading-none font-bold text-[#f0d78c]">Choose a game</h1>
        <ul className="mt-8 grid list-none gap-4 p-0 md:grid-cols-2 xl:grid-cols-3">
          {games.map((game) => (
            <li key={game.href} className="min-w-0 md:max-xl:last:odd:col-span-2">
              <Link
                href={game.href}
                className="group flex h-full items-center gap-3 rounded-2xl border border-[#e4c36a]/30 bg-[rgba(16,18,24,0.82)] p-3 sm:p-4 shadow-[0_16px_40px_rgba(0,0,0,0.35)] transition hover:border-[#e4c36a] hover:bg-[rgba(22,25,32,0.94)]"
              >
                <game.Logo className="size-16 sm:size-[72px] shrink-0 transition duration-200 group-hover:scale-105" />
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-2xl leading-none sm:text-3xl font-bold">{game.name}</span>
                  <span className="mt-1 block text-sm text-[#a89b86]">
                    {game.details.map((detail, i) => (
                      <span key={detail}>
                        <span className="whitespace-nowrap">
                          {detail}
                          {i < game.details.length - 1 && ' ·'}
                        </span>{' '}
                      </span>
                    ))}
                  </span>
                </span>
                <span className="rounded-full bg-[linear-gradient(180deg,#f0d78c,#c9a227)] px-4 py-2 text-sm font-extrabold text-[#1a1408] transition group-hover:brightness-105">
                  Play
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
