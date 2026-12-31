import { get, post } from '../api';

interface Wallet {
  balance: number;
}

/** Money won or bet. The server counts each id once, so sending it again is safe. */
export interface Change {
  id: string;
  amount: number;
}

export const fetchBalance = async () => (await get<Wallet>('wallet')).balance;
export const sendChange = async (change: Change) => (await post<Wallet>('wallet/changes', change)).data.balance;

export const requestRefill = async () => (await post<Wallet>('wallet/refill')).data.balance;

/** Like crypto.randomUUID, which is missing when a phone opens the site over plain http. */
export function createId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}
