'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { useHydrated } from '@/hooks/useHydrated';
import { useMoneyInPlay } from '@/hooks/useMoneyInPlay';
import { formatMoney } from '@/lib/poker/format';
import { BUY_IN } from '@/lib/poker/gameEngine';
import { isSeated, usePokerStore } from '@/stores/pokerStore';
import { isBroke, useWalletStore } from '@/stores/walletStore';
import { BaccaratLogo, BingoLogo, BlackjackLogo, CrapsLogo, PokerLogo, RouletteLogo, SlotsLogo } from './GameLogos';
import { OutOfMoney } from './OutOfMoney';

const games = [
  {
    href: '/poker',
    Logo: PokerLogo,
    name: 'Texas Hold’em',
    details: [`Buy-in ${formatMoney(BUY_IN)}`, '9-max tournament', 'Nit game'],
    buyIn: BUY_IN,
  },
  {
    href: '/blackjack',
    Logo: BlackjackLogo,
    name: 'Blackjack',
    details: ['You vs the dealer', 'Split', 'Double', 'Insurance'],
    buyIn: 0,
  },
  {
    href: '/baccarat',
    Logo: BaccaratLogo,
    name: 'Baccarat',
    details: ['Player', 'Banker', 'Tie', 'Pairs', 'No commission'],
    buyIn: 0,
  },
  {
    href: '/roulette',
    Logo: RouletteLogo,
    name: 'Roulette',
    details: ['Single zero', 'Numbers', 'Splits', 'Dozens', 'Colours'],
    buyIn: 0,
  },
  {
    href: '/craps',
    Logo: CrapsLogo,
    name: 'Craps',
    details: ['Pass Line', 'Come', 'Odds', 'Place'],
    buyIn: 0,
  },
  {
    href: '/slots',
    Logo: SlotsLogo,
    name: 'Slots',
    details: ['5 reels', '10 lines', 'Wilds', 'Free spins'],
    buyIn: 0,
  },
  {
    href: '/bingo',
    Logo: BingoLogo,
    name: 'Bingo',
    details: ['75 balls', '1 to 4 cards', 'Lines', 'Corners', 'Big X'],
    buyIn: 0,
  },
];

/** The player's money, for the corner of the home page. */
export function HomeBalance() {
  const hydrated = useHydrated();
  const balance = useWalletStore((s) => s.balance);
  return (
    <dl className="m-0 flex items-center gap-2 rounded-full border border-[#e4c36a]/45 bg-[rgba(16,18,24,0.82)] px-4 py-1.5">
      <dt>
        <span className="sr-only">Balance</span>
        <WalletIcon />
      </dt>
      {/* The saved balance is only known in the browser. */}
      <dd className={`m-0 text-xl leading-tight font-extrabold text-[#f0d78c] tabular-nums ${hydrated ? '' : 'invisible'}`}>
        {formatMoney(balance)}
      </dd>
    </dl>
  );
}

function WalletIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-5 shrink-0 text-[#e4c36a]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M18 7V5a1.5 1.5 0 0 0-1.5-1.5H5.5a2.5 2.5 0 0 0 0 5H19a2 2 0 0 1 2 2V18a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18V6" />
      <path d="M21 12h-4.5a2.25 2.25 0 0 0 0 4.5H21" />
    </svg>
  );
}

export function GameList() {
  const hydrated = useHydrated();
  const balance = useWalletStore((s) => s.balance);
  const seated = usePokerStore((s) => isSeated(s.game));
  const inPlay = useMoneyInPlay();

  return (
    <>
      {hydrated && isBroke(balance) && (
        <div className="mt-5">
          <OutOfMoney />
        </div>
      )}
      <ul className="mt-8 grid list-none gap-4 [@media(max-height:600px)]:mt-4 [@media(max-height:600px)]:gap-2 p-0 md:grid-cols-2 [@media(max-height:600px)_and_(min-width:560px)]:grid-cols-2">
        {games.map((game) => {
          const resume = hydrated && inPlay?.href === game.href;
          const locked = hydrated && balance < game.buyIn && !seated;
          return (
            <li key={game.href} className="min-w-0 md:last:odd:col-span-2 [@media(max-height:600px)_and_(min-width:560px)]:last:odd:col-span-2">
              <Card href={locked ? null : game.href}>
                <game.Logo className="size-16 shrink-0 transition duration-200 group-hover:scale-105 sm:size-[72px] [@media(max-height:600px)]:size-11" />
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-2xl leading-none font-bold sm:text-3xl [@media(max-height:600px)]:text-xl">{game.name}</span>
                  <span className="mt-1 block text-sm text-[#a89b86] [@media(max-height:600px)_and_(min-width:560px)_and_(max-width:767px)]:hidden">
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
                {locked ? (
                  <span className="text-right text-sm leading-tight font-bold text-[#ffb4a8]">
                    Need
                    <br />
                    {formatMoney(game.buyIn)}
                  </span>
                ) : (
                  <span className="rounded-full bg-[linear-gradient(180deg,#f0d78c,#c9a227)] px-4 py-2 text-sm font-extrabold text-[#1a1408] transition group-hover:brightness-105">
                    {resume ? 'Resume' : 'Play'}
                  </span>
                )}
              </Card>
            </li>
          );
        })}
      </ul>
    </>
  );
}

const card =
  'flex h-full items-center gap-3 rounded-2xl border border-[#e4c36a]/30 bg-[rgba(16,18,24,0.82)] p-3 shadow-[0_16px_40px_rgba(0,0,0,0.35)] sm:p-4 [@media(max-height:600px)]:px-3 [@media(max-height:600px)]:py-1.5';

/** A card without a destination cannot be opened. */
function Card({ href, children }: { href: string | null; children: ReactNode }) {
  if (href === null) return <div className={`${card} opacity-70`}>{children}</div>;
  return (
    <Link href={href} className={`group ${card} transition hover:border-[#e4c36a] hover:bg-[rgba(22,25,32,0.94)]`}>
      {children}
    </Link>
  );
}
