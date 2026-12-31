'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { formatMoney } from '@/lib/poker/format';
import { fetchHistory, type Entry, type Game } from '@/lib/wallet/api';
import { useAccountStore } from '@/stores/accountStore';
import { showError } from '@/stores/toastStore';
import { useWalletStore } from '@/stores/walletStore';
import { sendChanges } from '@/stores/walletSync';
import { BaccaratLogo, BingoLogo, BlackjackLogo, CrapsLogo, PokerLogo, RouletteLogo, SlotsLogo } from './GameLogos';
import { WalletIcon } from './HomeHeader';
import { PLAIN, button, focus } from './tableButtons';

const GAMES: Record<Game, { name: string; Logo: typeof PokerLogo }> = {
  poker: { name: 'Texas Hold’em', Logo: PokerLogo },
  blackjack: { name: 'Blackjack', Logo: BlackjackLogo },
  baccarat: { name: 'Baccarat', Logo: BaccaratLogo },
  roulette: { name: 'Roulette', Logo: RouletteLogo },
  craps: { name: 'Craps', Logo: CrapsLogo },
  slots: { name: 'Slots', Logo: SlotsLogo },
  bingo: { name: 'Bingo', Logo: BingoLogo },
};

/** Also pays back what was not lost, so money coming in is not always a win. */
function describe({ kind, game, amount }: Entry): string {
  if (kind === 'opening') return 'Opening balance';
  if (kind === 'refill') return 'Top up';
  if (game === 'poker') return amount < 0 ? 'Buy-in' : 'Prize';
  return amount < 0 ? 'Bet' : 'Payout';
}

function dayOf(at: string): string {
  const date = new Date(at);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

const timeOf = (at: string) => new Date(at).toLocaleTimeString('en-GB');

function byDay(entries: Entry[]): { day: string; entries: Entry[] }[] {
  const days: { day: string; entries: Entry[] }[] = [];
  for (const entry of entries) {
    const day = dayOf(entry.at);
    if (days.at(-1)?.day === day) days.at(-1)?.entries.push(entry);
    else days.push({ day, entries: [entry] });
  }
  return days;
}

/** Everything that happened to the player's money, the latest first. */
export function History() {
  const router = useRouter();
  const account = useAccountStore((s) => s.account);
  const balance = useWalletStore((s) => s.balance);
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [next, setNext] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  /** Only the answer to the latest question counts. */
  const asked = useRef(0);
  const id = account?.id;

  useEffect(() => {
    if (account === null) router.replace('/login');
  }, [account, router]);

  const load = useCallback(async (before?: number) => {
    const question = ++asked.current;
    setBusy(true);
    setFailed(false);
    try {
      // What was just played has to be in the list.
      await sendChanges();
      const page = await fetchHistory(before);
      if (question !== asked.current) return;
      setEntries((shown) => (before === undefined ? page.entries : [...(shown ?? []), ...page.entries]));
      setNext(page.next);
    } catch (error) {
      if (question !== asked.current) return;
      setFailed(true);
      showError(error);
    }
    setBusy(false);
  }, []);

  // Starts over when the balance changes, such as after a top up.
  useEffect(() => {
    if (id !== undefined) void load();
    return () => {
      asked.current++;
    };
  }, [id, balance, load]);

  return (
    <section className="rounded-3xl border border-[#e4c36a]/30 bg-[rgba(16,18,24,0.88)] p-5 shadow-[0_24px_60px_rgba(0,0,0,0.4)] sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-4">
        <h1 className="m-0 font-display text-4xl leading-tight font-bold text-[#f0d78c] sm:text-5xl">Transactions</h1>
        <Link href="/" className={`grid min-h-11 place-items-center rounded-xl px-5 text-sm font-extrabold transition hover:border-[#e4c36a] max-sm:w-full ${PLAIN} ${focus}`}>
          Back to games
        </Link>
      </div>

      {entries === null && !failed && <p className="m-0 py-10 text-center text-[#a89b86]">One moment…</p>}

      {entries !== null && (
        <table className="mt-4 w-full border-collapse text-left">
          <thead className="text-sm text-[#a89b86] max-sm:sr-only">
            <tr>
              <th className="py-3 pr-4 font-semibold">Transaction</th>
              <th className="px-4 py-3 font-semibold">Time</th>
              <th className="px-4 py-3 text-right font-semibold">Amount</th>
              <th className="py-3 pl-4 text-right font-semibold">Balance</th>
            </tr>
          </thead>
          {byDay(entries).map(({ day, entries: list }) => (
            <tbody key={day}>
              <tr>
                <th colSpan={4} scope="rowgroup" className="border-b border-[#e4c36a]/20 pt-6 pb-2 text-sm font-extrabold text-[#e4c36a]">
                  {day}
                </th>
              </tr>
              {list.map((entry) => (
                <Row key={entry.seq} entry={entry} />
              ))}
            </tbody>
          ))}
        </table>
      )}

      {(next !== null || failed) && (
        <div className="mt-6 text-center">
          <button type="button" disabled={busy} onClick={() => load(entries === null ? undefined : (next ?? undefined))} className={`${button} ${PLAIN}`}>
            {busy ? 'One moment…' : failed ? 'Try again' : 'Show more'}
          </button>
        </div>
      )}
    </section>
  );
}

function Row({ entry }: { entry: Entry }) {
  const game = entry.game && GAMES[entry.game];
  const what = describe(entry);
  const time = timeOf(entry.at);
  const balance = formatMoney(entry.balance);
  return (
    <tr className="border-b border-white/[0.06]">
      <td className="py-2.5 pr-4 max-sm:pr-2">
        <span className="flex items-center gap-3">
          {game ? (
            <game.Logo className="size-10 shrink-0" />
          ) : (
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#e4c36a]/15">
              <WalletIcon />
            </span>
          )}
          <span className="min-w-0">
            <span className="block leading-tight font-bold">{game ? game.name : what}</span>
            <span className="block text-sm text-[#a89b86]">
              {game && what}
              <span className="sm:hidden">
                {game && ' · '}
                {time}
              </span>
            </span>
          </span>
        </span>
      </td>
      <td className="px-4 py-2.5 text-[#a89b86] tabular-nums max-sm:hidden">{time}</td>
      <td className={`px-4 py-2.5 text-right font-extrabold whitespace-nowrap tabular-nums max-sm:px-0 ${entry.amount < 0 ? 'text-[#ff9d94]' : 'text-[#9fd8a4]'}`}>
        {entry.amount < 0 ? '−' : '+'}
        {formatMoney(Math.abs(entry.amount))}
        <span className="block text-sm font-semibold text-[#a89b86] sm:hidden">{balance}</span>
      </td>
      <td className="py-2.5 pl-4 text-right font-semibold whitespace-nowrap tabular-nums max-sm:hidden">{balance}</td>
    </tr>
  );
}
