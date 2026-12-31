'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { formatMoney } from '@/lib/poker/format';
import { PRIZES } from '@/lib/poker/icm';
import { fetchBalances, fetchStats, type Balances, type GameTotal, type Range, type Stats as Numbers } from '@/lib/wallet/api';
import { useAccountStore } from '@/stores/accountStore';
import { showError } from '@/stores/toastStore';
import { cents, useWalletStore } from '@/stores/walletStore';
import { sendChanges } from '@/stores/walletSync';
import { GAMES } from '../games';
import { PLAIN, button, focus } from '../tableButtons';
import { BalanceChart } from './BalanceChart';

const RANGES: [Range, string][] = [
  ['DAY', '24 hours'],
  ['WEEK', '7 days'],
  ['MONTH', '30 days'],
  ['ALL', 'All time'],
];

const card =
  'rounded-3xl border border-[#e4c36a]/30 bg-[rgba(16,18,24,0.88)] p-5 shadow-[0_24px_60px_rgba(0,0,0,0.4)] sm:p-8';
const heading = 'm-0 font-display text-3xl leading-none font-bold text-[#f0d78c]';

const signed = (amount: number) => `${amount < 0 ? '−' : amount > 0 ? '+' : ''}${formatMoney(Math.abs(amount))}`;
const dateOf = (at: string) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/** How the player has been doing: the balance over time, each game, and their records. */
export function Stats() {
  const router = useRouter();
  const account = useAccountStore((s) => s.account);
  const balance = useWalletStore((s) => s.balance);
  const [range, setRange] = useState<Range>('WEEK');
  const [balances, setBalances] = useState<Balances | null>(null);
  const [numbers, setNumbers] = useState<Numbers | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  /** Only the answer to the latest question counts. */
  const asked = useRef(0);
  const id = account?.id;

  useEffect(() => {
    if (account === null) router.replace('/login');
  }, [account, router]);

  const load = useCallback(async () => {
    const question = ++asked.current;
    setBusy(true);
    setFailed(false);
    try {
      // What was just played counts too.
      await sendChanges();
      const [line, all] = await Promise.all([fetchBalances(range), fetchStats()]);
      if (question !== asked.current) return;
      setBalances(line);
      setNumbers(all);
    } catch (error) {
      if (question !== asked.current) return;
      setFailed(true);
      showError(error);
    }
    setBusy(false);
  }, [range]);

  useEffect(() => {
    if (id !== undefined) void load();
    return () => {
      asked.current++;
    };
  }, [id, balance, load]);

  const change = balances ? cents(balances.points[balances.points.length - 1].balance - balances.points[0].balance) : 0;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <section className={`${card} lg:col-span-2`}>
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-4">
          <h1 className="m-0 font-display text-4xl leading-tight font-bold text-[#f0d78c] sm:text-5xl">Statistics</h1>
          <Link href="/" className={`grid min-h-11 place-items-center rounded-xl px-5 text-sm font-extrabold transition hover:border-[#e4c36a] max-sm:w-full ${PLAIN} ${focus}`}>
            Back to games
          </Link>
        </div>

        {!balances && !failed && <p className="m-0 py-10 text-center text-[#a89b86]">One moment…</p>}
        {failed && (
          <p className="mt-6 mb-0 text-center">
            <button type="button" onClick={load} className={`${button} ${PLAIN}`}>
              Try again
            </button>
          </p>
        )}
        {balances && (
          <>
            <div className="mt-5 mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
              <p className="m-0 leading-tight">
                <span className="block text-[#a89b86]">Balance</span>
                <span className="block text-4xl font-extrabold">{formatMoney(balance)}</span>
                <span className="block text-[#a89b86]">
                  {change === 0 ? 'No change' : signed(change)} {range === 'ALL' ? 'since you joined' : `in the last ${RANGES.find(([r]) => r === range)?.[1]}`}
                </span>
              </p>
              <div role="group" aria-label="Time shown" className="flex rounded-xl border border-[#e4c36a]/35 p-1 max-sm:w-full">
                {RANGES.map(([value, name]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={range === value}
                    onClick={() => setRange(value)}
                    className={`min-h-10 cursor-pointer rounded-lg px-3 text-sm font-bold whitespace-nowrap transition max-sm:flex-1 max-sm:px-1 ${focus} ${
                      range === value ? 'bg-[#e4c36a]/20 text-[#f0d78c]' : 'text-[#c9bda6] hover:text-[#f0d78c]'
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>
            <div aria-busy={busy} className={`transition-opacity ${busy ? 'opacity-50' : ''}`}>
              <BalanceChart balances={balances} />
            </div>
          </>
        )}
      </section>

      {numbers && (
        <>
          <Games games={numbers.games} />
          <Records numbers={numbers} />
        </>
      )}
    </div>
  );
}

/** Won and lost with each game, the best first. */
function Games({ games }: { games: GameTotal[] }) {
  const rows = games.map((g) => ({ ...g, net: cents(g.paid - g.bet) })).sort((a, b) => b.net - a.net);
  const most = Math.max(1, ...rows.map((r) => Math.abs(r.net)));
  const total = cents(rows.reduce((sum, r) => sum + r.net, 0));

  return (
    <section className={card}>
      <h2 className={heading}>Games</h2>
      {rows.length === 0 ? (
        <p className="mt-4 mb-0 text-[#a89b86]">Nothing yet. Play a game and see here how it went.</p>
      ) : (
        <>
          <p className="mt-2 mb-0 text-[#a89b86]">
            All time, all games together: <strong className="text-[#f6f1e7]">{signed(total)}</strong>
          </p>
          <table className="mt-4 w-full border-collapse text-left tabular-nums">
            <thead className="text-sm text-[#a89b86]">
              <tr>
                <th className="py-2 pr-3 font-semibold">Game</th>
                <th className="px-3 py-2 text-right font-semibold max-md:hidden">Bet</th>
                <th className="px-3 py-2 text-right font-semibold max-md:hidden">Paid out</th>
                <th aria-hidden className="w-[34%] max-sm:hidden" />
                <th className="py-2 pl-3 text-right font-semibold">Won or lost</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ game, bet, paid, net }) => {
                const known = game && GAMES[game];
                return (
                  <tr key={game ?? 'earlier'} className="border-t border-white/[0.08]">
                    <th scope="row" className="py-2.5 pr-3 font-bold">
                      <span className="flex items-center gap-3">
                        {known ? <known.Logo className="size-9 shrink-0" /> : <span className="size-9 shrink-0 max-sm:hidden" />}
                        {known ? known.name : 'Earlier games'}
                      </span>
                    </th>
                    <td className="px-3 text-right text-[#c9bda6] max-md:hidden">{formatMoney(bet)}</td>
                    <td className="px-3 text-right text-[#c9bda6] max-md:hidden">{formatMoney(paid)}</td>
                    {/* Losses to the left of the middle, winnings to the right. */}
                    <td aria-hidden className="px-3 max-sm:hidden">
                      <span className="relative block h-9">
                        <span className="absolute inset-y-0 left-1/2 w-px bg-white/25" />
                        <span
                          className={`absolute top-1/2 h-3.5 -translate-y-1/2 ${net < 0 ? 'right-1/2 rounded-l bg-[#e66767]' : 'left-1/2 rounded-r bg-[#3987e5]'}`}
                          style={{ width: `${(Math.abs(net) / most) * 50}%` }}
                        />
                      </span>
                    </td>
                    <td className="py-2.5 pl-3 text-right font-extrabold whitespace-nowrap">{signed(net)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {rows.some((r) => r.game === null) && (
            <p className="mt-4 mb-0 text-sm text-[#a89b86]">Earlier games were played before we noted which game it was.</p>
          )}
        </>
      )}
    </section>
  );
}

function Records({ numbers }: { numbers: Numbers }) {
  const { highestBalance, biggestPayout, pokerEntries, pokerPrizes, longestBonusStreak } = numbers;
  // Every place has its own prize, so the money tells who came first.
  const wins = pokerPrizes.find((prize) => prize.amount === PRIZES[0])?.times ?? 0;
  const from = biggestPayout?.game ? `${GAMES[biggestPayout.game].name}, ` : '';

  return (
    <section className={card}>
      <h2 className={heading}>Your records</h2>
      <dl className="m-0 mt-3">
        <Record name="Highest balance" value={formatMoney(highestBalance.amount)}>
          {dateOf(highestBalance.at)}
        </Record>
        <Record name="Biggest payout" value={biggestPayout ? formatMoney(biggestPayout.amount) : '–'}>
          {biggestPayout ? `${from}${dateOf(biggestPayout.at)}` : 'Nothing won yet'}
        </Record>
        <Record name="Poker tournaments won" value={String(wins)}>
          {pokerEntries === 0 ? 'None played yet' : `Out of ${pokerEntries} played`}
        </Record>
        <Record name="Longest daily bonus streak" value={`${longestBonusStreak} ${longestBonusStreak === 1 ? 'day' : 'days'}`}>
          {longestBonusStreak === 0 ? 'The gift at the top is waiting' : 'Days in a row'}
        </Record>
      </dl>
      <Link href="/history" className={`mt-5 grid min-h-11 place-items-center rounded-xl px-5 text-sm font-extrabold transition hover:border-[#e4c36a] ${PLAIN} ${focus}`}>
        See every transaction
      </Link>
    </section>
  );
}

function Record({ name, value, children }: { name: string; value: string; children: ReactNode }) {
  return (
    <div className="border-b border-white/[0.08] py-3.5">
      <dt className="text-[#c9bda6]">{name}</dt>
      <dd className="m-0 text-2xl leading-tight font-extrabold">{value}</dd>
      <dd className="m-0 text-sm text-[#a89b86]">{children}</dd>
    </div>
  );
}
