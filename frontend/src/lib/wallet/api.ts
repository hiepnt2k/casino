import { get, post } from '../api';

interface Wallet {
  balance: number;
}

export type Game = 'poker' | 'blackjack' | 'baccarat' | 'roulette' | 'craps' | 'slots' | 'bingo';

/** Money won or bet. The server counts each id once, so sending it again is safe. */
export interface Change {
  id: string;
  game?: Game;
  amount: number;
  /** A bet taken back before it was played. */
  returned?: boolean;
}

/** One line of the player's list of transactions. */
export interface Entry {
  seq: number;
  kind: 'opening' | 'play' | 'return' | 'refill' | 'daily';
  game: Game | null;
  amount: number;
  balance: number;
  at: string;
}

/** The daily bonus. */
export interface Daily {
  /** Days in a row, from 1: the one to collect when ready, otherwise the one collected today. */
  day: number;
  ready: boolean;
  /** The money for each day. After the last it starts over. */
  rewards: number[];
  /** When the following day begins. */
  nextAt: string;
}

export type Range = 'DAY' | 'WEEK' | 'MONTH' | 'ALL';

/** Each balance counts from its time until the next point. There is always at least one. */
export interface Balances {
  from: string;
  to: string;
  points: { at: string; balance: number }[];
}

export interface GameTotal {
  /** Null for what was played before games were written down. */
  game: Game | null;
  bet: number;
  paid: number;
}

interface Best {
  game: Game | null;
  amount: number;
  at: string;
}

export interface Stats {
  games: GameTotal[];
  highestBalance: Best;
  biggestPayout: Best | null;
  pokerEntries: number;
  pokerPrizes: { amount: number; times: number }[];
  longestBonusStreak: number;
}

export const fetchBalance = async () => (await get<Wallet>('wallet')).balance;
export const sendChange = async (change: Change) => (await post<Wallet>('wallet/changes', change)).data.balance;

/** The latest entries, or those before the `next` of an earlier answer. */
export const fetchHistory = (before?: number) =>
  get<{ entries: Entry[]; next: number | null }>(before === undefined ? 'wallet/changes' : `wallet/changes?before=${before}`);
export const requestRefill = async () => (await post<Wallet>('wallet/refill')).data.balance;
export const fetchStats = () => get<Stats>('wallet/stats');
export const fetchBalances = (range: Range) => get<Balances>(`wallet/stats/balance?range=${range}`);
export const fetchDaily = () => get<Daily>('wallet/daily');
export const requestDaily = async () => (await post<Wallet & { daily: Daily }>('wallet/daily')).data;

/** Like crypto.randomUUID, which is missing when a phone opens the site over plain http. */
export function createId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}
