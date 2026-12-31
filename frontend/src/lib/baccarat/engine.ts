import type { Card } from '@/lib/poker/types';
import { createDeck, shuffle } from '@/lib/poker/deck';

export const MIN_BET = 5;
const DECKS = 8;
/** The cut card: the shoe is replaced before a coup starts with fewer cards than this. */
const CUT_CARD = 16;

export type BacSide = 'player' | 'banker';
export type BacWinner = BacSide | 'tie';
export type BacSpot = BacWinner | 'playerPair' | 'bankerPair';
export type BacBets = Record<BacSpot, number>;

export const SPOTS: BacSpot[] = ['player', 'banker', 'tie', 'playerPair', 'bankerPair'];
export const NO_BETS: BacBets = { player: 0, banker: 0, tie: 0, playerPair: 0, bankerPair: 0 };

export interface BacState {
  shoe: Card[];
  player: Card[];
  banker: Card[];
  /** How many hands have been turned over: none, the player's, then both. */
  turned: 0 | 1 | 2;
  bets: BacBets;
  /** Chips each spot gets back at settlement, including the stake. */
  returned: BacBets;
  /** Money the player can bet. The store fills it in from the shared wallet. */
  bankroll: number;
  phase: 'betting' | 'dealing' | 'settled';
  message: string;
  net: number;
  round: number;
  /** Winners since the shoe was opened, oldest first. */
  history: BacWinner[];
}

export function createBacState(): BacState {
  return {
    shoe: freshShoe(),
    player: [],
    banker: [],
    turned: 0,
    bets: NO_BETS,
    returned: NO_BETS,
    bankroll: 0,
    phase: 'betting',
    message: 'Pick a chip, then tap a spot to bet.',
    net: 0,
    round: 0,
    history: [],
  };
}

/** Aces count 1, tens and faces 0. */
function points(card: Card): number {
  if (card.rank === 'A') return 1;
  return 'TJQK'.includes(card.rank) ? 0 : Number(card.rank);
}

/** Only the last digit of the sum counts. */
export function handTotal(cards: Card[]): number {
  return cards.reduce((sum, card) => sum + points(card), 0) % 10;
}

export function totalBet(bets: BacBets): number {
  return SPOTS.reduce((sum, spot) => sum + bets[spot], 0);
}

/** Who takes a third card next. Nobody has a choice: the table rules decide. */
export function nextDraw(player: Card[], banker: Card[]): BacSide | null {
  if (banker.length > 2) return null;
  const p = handTotal(player);
  const b = handTotal(banker);
  if (player.length === 2) {
    if (p >= 8 || b >= 8) return null;
    if (p <= 5) return 'player';
    return b <= 5 ? 'banker' : null;
  }
  const third = points(player[2]);
  const draws =
    b <= 2 ||
    (b === 3 && third !== 8) ||
    (b === 4 && third >= 2 && third <= 7) ||
    (b === 5 && third >= 4 && third <= 7) ||
    (b === 6 && (third === 6 || third === 7));
  return draws ? 'banker' : null;
}

export function dealCoup(state: BacState, bets: BacBets): BacState {
  if (state.phase === 'dealing') return state;
  const total = totalBet(bets);
  if (total < MIN_BET || total > state.bankroll) return state;

  const reshuffle = state.shoe.length < CUT_CARD;
  const shoe = reshuffle ? freshShoe() : state.shoe;
  return {
    ...state,
    shoe: shoe.slice(4),
    player: [shoe[0], shoe[2]],
    banker: [shoe[1], shoe[3]],
    turned: 0,
    bets,
    returned: NO_BETS,
    bankroll: state.bankroll - total,
    phase: 'dealing',
    message: reshuffle ? 'New shoe. No more bets.' : 'No more bets.',
    net: 0,
    round: state.round + 1,
    history: reshuffle ? [] : state.history,
  };
}

/** One visible dealer move: turn a hand, draw a third card, or settle. */
export function coupStep(state: BacState): BacState {
  if (state.phase !== 'dealing') return state;
  const { player, banker, shoe } = state;
  if (state.turned === 0) return { ...state, turned: 1, message: `Player shows ${handTotal(player)}.` };
  if (state.turned === 1) return { ...state, turned: 2, message: `Banker shows ${handTotal(banker)}.` };

  const draw = nextDraw(player, banker);
  if (draw === 'player') {
    return { ...state, shoe: shoe.slice(1), player: [...player, shoe[0]], message: 'Player draws a third card.' };
  }
  if (draw === 'banker') {
    return { ...state, shoe: shoe.slice(1), banker: [...banker, shoe[0]], message: 'Banker draws a third card.' };
  }
  return settle(state);
}

export function clearTable(state: BacState): BacState {
  if (state.phase !== 'settled') return state;
  const { shoe, bankroll, round, history } = state;
  return { ...createBacState(), shoe, bankroll, round, history };
}

export function winnerOf(player: Card[], banker: Card[]): BacWinner {
  const p = handTotal(player);
  const b = handTotal(banker);
  if (p === b) return 'tie';
  return p > b ? 'player' : 'banker';
}

function isPair(cards: Card[]): boolean {
  return cards[0].rank === cards[1].rank;
}

/** Stake included. No commission is taken: instead, a banker win with 6 pays half. */
export function payouts(bets: BacBets, player: Card[], banker: Card[]): BacBets {
  const winner = winnerOf(player, banker);
  const push = winner === 'tie' ? 1 : 0;
  const bankerPays = handTotal(banker) === 6 ? 1.5 : 2;
  return {
    player: bets.player * (winner === 'player' ? 2 : push),
    banker: bets.banker * (winner === 'banker' ? bankerPays : push),
    tie: bets.tie * (winner === 'tie' ? 9 : 0),
    playerPair: bets.playerPair * (isPair(player) ? 12 : 0),
    bankerPair: bets.bankerPair * (isPair(banker) ? 12 : 0),
  };
}

function settle(state: BacState): BacState {
  const { player, banker, bets } = state;
  const winner = winnerOf(player, banker);
  const returned = payouts(bets, player, banker);
  const back = totalBet(returned);
  const p = handTotal(player);
  const b = handTotal(banker);
  let message = winner === 'player' ? `Player wins, ${p} to ${b}.` : `Banker wins, ${b} to ${p}.`;
  if (winner === 'tie') message = `Tie at ${p}. Player and Banker bets are returned.`;
  if (winner === 'banker' && b === 6 && bets.banker > 0) message += ' A winning 6 pays half.';
  return {
    ...state,
    returned,
    bankroll: state.bankroll + back,
    net: back - totalBet(bets),
    phase: 'settled',
    message,
    history: [...state.history, winner],
  };
}

function freshShoe(): Card[] {
  return shuffle(Array.from({ length: DECKS }, () => createDeck()).flat());
}
