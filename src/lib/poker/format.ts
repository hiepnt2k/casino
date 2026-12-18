/** Cash shown on the high-roller table. */
export function formatMoney(amount: number): string {
  return `$${Math.trunc(amount).toLocaleString('en-US')}`;
}
