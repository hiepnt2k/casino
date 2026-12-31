/** Tournament chips: stacks, bets, blinds and pots. */
export function formatChips(amount: number): string {
  return Math.trunc(amount).toLocaleString('en-US');
}

/** Real money: the balance, the buy-in and prizes. Blackjack can leave half a dollar. */
export function formatMoney(amount: number): string {
  return `$${amount.toLocaleString('en-US', { maximumFractionDigits: 1 })}`;
}

/** 1st, 2nd, 3rd, 4th... */
export function formatPlace(place: number): string {
  return `${place}${['th', 'st', 'nd', 'rd'][place] ?? 'th'}`;
}
