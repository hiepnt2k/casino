import type { Reads } from './reads';

export type Suit = 'hearts' | 'diamonds' | 'clubs' | 'spades';
export type Rank =
  | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | 'T' | 'J' | 'Q' | 'K' | 'A';

export interface Card {
  rank: Rank;
  suit: Suit;
}

export type Street = 'preflop' | 'flop' | 'turn' | 'river' | 'showdown';
export type PlayerAction = 'fold' | 'check' | 'call' | 'bet' | 'raise' | 'all-in';

export interface Player {
  id: number;
  name: string;
  chips: number;
  holeCards: Card[];
  isHuman: boolean;
  isFolded: boolean;
  isAllIn: boolean;
  betThisStreet: number;
  totalBet: number;
  hasActed: boolean;
  /** Hands in a row with no voluntary money in the pot. Blinds do not count. */
  handsIdle: number;
  /** Put chips in this hand beyond the forced blinds. */
  enteredPot: boolean;
}

export interface ActionResult {
  type: PlayerAction;
  amount?: number;
}

export interface TableAction {
  playerId: number;
  street: Street;
  kind: 'fold' | 'check' | 'call' | 'bet' | 'raise';
  /** This player's bet on the street after the action. */
  to: number;
  /** Chips this action added. */
  paid: number;
  /** Chips needed to call before the action. */
  facing: number;
  /** Pot before the action. */
  pot: number;
}

export interface Finish {
  playerId: number;
  place: number;
  prize: number;
}

export interface GameState {
  players: Player[];
  communityCards: Card[];
  deck: Card[];
  pot: number;
  sidePots: { amount: number; eligible: number[] }[];
  street: Street;
  dealerIndex: number;
  currentPlayerIndex: number;
  currentBet: number;
  minRaise: number;
  smallBlind: number;
  bigBlind: number;
  /** Index into the high-roller blind ladder. Rises every fixed number of hands. */
  blindLevel: number;
  handNumber: number;
  winners: { playerId: number; amount: number; handName?: string; cards?: Card[] }[];
  lastAction: string;
  isHandOver: boolean;
  waitingForHuman: boolean;
  /** Board is running out one street at a time after an all-in. */
  runout: boolean;
  /** Actions this hand, including earlier streets. Blinds are not listed. */
  history: TableAction[];
  /** Player who has gone longest without voluntarily entering a pot. */
  nitId: number | null;
  /** Habits the bots have picked up on in finished hands. */
  reads: Reads;
  /** Same, including the hand in progress. Becomes `reads` on the next deal. */
  notes: Reads;
  /** Prize money by place, first place first. */
  prizes: readonly number[];
  /** Players already out, plus the champion once the game ends. */
  finishes: Finish[];
}

export const RANK_VALUES: Record<Rank, number> = {
  '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8,
  '9': 9, 'T': 10, 'J': 11, 'Q': 12, 'K': 13, 'A': 14,
};

export const SUIT_SYMBOLS: Record<Suit, string> = {
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
  spades: '♠',
};

export const BOT_NAMES = [
  'AceBot',
  'BluffKing',
  'IceQueen',
  'SharkAI',
  'ProMax',
  'NitFox',
  'LagWolf',
  'RiverRat',
];
