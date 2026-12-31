import type { GameState, Player } from './types';

function dealtSeats(state: GameState): number[] {
  const n = state.players.length;
  const seats: number[] = [];
  for (let i = 0; i < n; i++) {
    const seat = (state.dealerIndex + i) % n;
    if (state.players[seat].holeCards.length > 0) seats.push(seat);
  }
  return seats;
}

/**
 * Seat name by how many players are left behind, so the first seat at a short table
 * uses a late-position chart rather than a 9-handed under-the-gun one.
 */
export function chartPosition(state: GameState, player: Player): string {
  const seats = dealtSeats(state);
  const spot = seats.findIndex((seat) => state.players[seat].id === player.id);
  if (seats.length === 2) return spot === 0 ? 'HU' : 'HUBB';
  if (spot === 0) return 'BTN';
  if (spot === 1) return 'SB';
  if (spot === 2) return 'BB';
  const fromButton = seats.length - spot;
  return ['CO', 'HJ', 'LJ', 'MP', 'UTG+1', 'UTG'][fromButton - 1] ?? 'UTG';
}

export function isBigBlind(position: string): boolean {
  return position === 'BB' || position === 'HUBB';
}
