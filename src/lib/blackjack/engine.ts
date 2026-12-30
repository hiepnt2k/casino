import type { Card } from '@/lib/poker/types';
import { createDeck, shuffle } from '@/lib/poker/deck';

export const MIN_BET = 5;
const DECKS = 6;
const MAX_HANDS = 4;

export type BjPhase = 'betting' | 'insurance' | 'player' | 'dealer' | 'settled';
export type BjOutcome = 'blackjack' | 'win' | 'lose' | 'push' | 'bust' | 'surrender';
export type BjAction = 'hit' | 'stand' | 'double' | 'split' | 'surrender';

export interface BjHand {
  cards: Card[];
  bet: number;
  /** No more decisions on this hand. */
  done: boolean;
  /** Made by splitting, so 21 on two cards is not a blackjack. */
  split: boolean;
  doubled: boolean;
  surrendered: boolean;
  outcome: BjOutcome | null;
  /** Chips returned at settlement, including the stake. */
  returned: number;
}

export interface BjState {
  shoe: Card[];
  hands: BjHand[];
  /** Hand being played. */
  active: number;
  dealer: Card[];
  dealerHoleHidden: boolean;
  /** Money the player can bet. The store fills it in from the shared wallet. */
  bankroll: number;
  /** Side bet that the dealer has blackjack. Pays 2 to 1. */
  insurance: number;
  phase: BjPhase;
  message: string;
  /** Chips won or lost across all hands and insurance. Zero until settled. */
  net: number;
  round: number;
}

export function createBjState(): BjState {
  return {
    shoe: freshShoe(),
    hands: [],
    active: 0,
    dealer: [],
    dealerHoleHidden: false,
    bankroll: 0,
    insurance: 0,
    phase: 'betting',
    message: 'Place your bet.',
    net: 0,
    round: 0,
  };
}

function cardValue(card: Card): number {
  if (card.rank === 'A') return 11;
  return 'TJQK'.includes(card.rank) ? 10 : Number(card.rank);
}

/** Best total, and whether an ace in it still counts as 11. */
export function handValue(cards: Card[]): { total: number; soft: boolean } {
  let total = cards.reduce((sum, card) => sum + cardValue(card), 0);
  let aces = cards.filter((card) => card.rank === 'A').length;
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return { total, soft: aces > 0 };
}

function isTwentyOne(cards: Card[]): boolean {
  return cards.length === 2 && handValue(cards).total === 21;
}

export function isBlackjack(hand: BjHand): boolean {
  return !hand.split && isTwentyOne(hand.cards);
}

/** Actions the rules and the bankroll allow right now. */
export function availableActions(state: BjState): BjAction[] {
  const hand = state.hands[state.active];
  if (state.phase !== 'player' || !hand || hand.done) return [];
  const actions: BjAction[] = ['hit', 'stand'];
  if (hand.cards.length !== 2) return actions;

  const affordable = state.bankroll >= hand.bet;
  if (affordable) actions.push('double');
  const pair = cardValue(hand.cards[0]) === cardValue(hand.cards[1]);
  if (affordable && pair && state.hands.length < MAX_HANDS) actions.push('split');
  if (!hand.split) actions.push('surrender');
  return actions;
}

export function dealHand(state: BjState, bet: number): BjState {
  if (state.phase !== 'betting') return state;
  if (!Number.isInteger(bet) || bet < MIN_BET || bet > state.bankroll) return state;

  const shoe = state.shoe.length < 52 ? freshShoe() : state.shoe;
  const [first, up, second, hole] = shoe;
  const next: BjState = {
    ...state,
    shoe: shoe.slice(4),
    hands: [newHand([first, second], bet, false)],
    active: 0,
    dealer: [up, hole],
    dealerHoleHidden: true,
    bankroll: state.bankroll - bet,
    insurance: 0,
    net: 0,
    round: state.round + 1,
  };

  if (up.rank === 'A' && next.bankroll >= bet / 2) {
    return { ...next, phase: 'insurance', message: 'Dealer shows an ace. Insurance?' };
  }
  return peek(next);
}

/** Answer the insurance offer. Insurance costs half the bet. */
export function decideInsurance(state: BjState, take: boolean): BjState {
  if (state.phase !== 'insurance') return state;
  const cost = state.hands[0].bet / 2;
  if (!take || state.bankroll < cost) return peek(state);
  return peek({ ...state, insurance: cost, bankroll: state.bankroll - cost });
}

export function act(state: BjState, action: BjAction): BjState {
  if (!availableActions(state).includes(action)) return state;
  const hand = state.hands[state.active];

  switch (action) {
    case 'stand':
      return advance(replaceActive(state, { ...hand, done: true }));
    case 'surrender':
      return advance(replaceActive(state, { ...hand, done: true, surrendered: true }));
    case 'hit': {
      const cards = [...hand.cards, state.shoe[0]];
      const done = handValue(cards).total >= 21;
      return advance(replaceActive(takeCards(state, 1), { ...hand, cards, done }));
    }
    case 'double': {
      const cards = [...hand.cards, state.shoe[0]];
      const paid = { ...takeCards(state, 1), bankroll: state.bankroll - hand.bet };
      return advance(
        replaceActive(paid, { ...hand, cards, bet: hand.bet * 2, doubled: true, done: true }),
      );
    }
    case 'split': {
      // Split aces get one card each and cannot be played further.
      const aces = hand.cards[0].rank === 'A';
      const pair = hand.cards.map((card, i) => {
        const cards = [card, state.shoe[i]];
        return { ...newHand(cards, hand.bet, true), done: aces || handValue(cards).total === 21 };
      });
      const paid = { ...takeCards(state, 2), bankroll: state.bankroll - hand.bet };
      return advance({ ...paid, hands: paid.hands.toSpliced(state.active, 1, ...pair) });
    }
  }
}

/** One visible dealer move: turn the hole card, draw to 17, then settle. */
export function dealerStep(state: BjState): BjState {
  if (state.phase !== 'dealer') return state;
  if (state.dealerHoleHidden) return { ...state, dealerHoleHidden: false };

  const contested = state.hands.some(
    (hand) => !hand.surrendered && !isBlackjack(hand) && handValue(hand.cards).total <= 21,
  );
  if (contested && handValue(state.dealer).total < 17) {
    return { ...takeCards(state, 1), dealer: [...state.dealer, state.shoe[0]] };
  }
  return settle(state);
}

export function nextBet(state: BjState): BjState {
  if (state.phase !== 'settled') return state;
  return {
    ...state,
    hands: [],
    active: 0,
    dealer: [],
    dealerHoleHidden: false,
    insurance: 0,
    net: 0,
    phase: 'betting',
    message: 'Place your bet.',
  };
}

function newHand(cards: Card[], bet: number, split: boolean): BjHand {
  return {
    cards,
    bet,
    split,
    done: false,
    doubled: false,
    surrendered: false,
    outcome: null,
    returned: 0,
  };
}

function takeCards(state: BjState, count: number): BjState {
  return { ...state, shoe: state.shoe.slice(count) };
}

function replaceActive(state: BjState, hand: BjHand): BjState {
  return { ...state, hands: state.hands.with(state.active, hand) };
}

/** The dealer checks for blackjack before the player acts. */
function peek(state: BjState): BjState {
  if (isTwentyOne(state.dealer) || isBlackjack(state.hands[0])) {
    return { ...state, phase: 'dealer', message: 'Checking for blackjack.' };
  }
  const message = state.insurance > 0 ? 'No dealer blackjack. Insurance loses.' : 'Your move.';
  return { ...state, phase: 'player', message };
}

/** Moves to the next unfinished hand, or to the dealer when none is left. */
function advance(state: BjState): BjState {
  const active = state.hands.findIndex((hand) => !hand.done);
  if (active < 0) return { ...state, phase: 'dealer', message: 'Dealer plays.' };
  const message =
    state.hands.length > 1 ? `Playing hand ${active + 1} of ${state.hands.length}.` : 'Your move.';
  return { ...state, active, message };
}

function settleHand(hand: BjHand, dealer: Card[]): BjHand {
  const { total } = handValue(hand.cards);
  const dealerTotal = handValue(dealer).total;
  const dealerBlackjack = isTwentyOne(dealer);
  const pay = (outcome: BjOutcome, multiple: number): BjHand => ({
    ...hand,
    outcome,
    returned: hand.bet * multiple,
  });

  if (hand.surrendered) return pay('surrender', 0.5);
  if (total > 21) return pay('bust', 0);
  if (isBlackjack(hand)) return dealerBlackjack ? pay('push', 1) : pay('blackjack', 2.5);
  if (dealerBlackjack) return pay('lose', 0);
  if (dealerTotal > 21 || total > dealerTotal) return pay('win', 2);
  return total === dealerTotal ? pay('push', 1) : pay('lose', 0);
}

function settle(state: BjState): BjState {
  const hands = state.hands.map((hand) => settleHand(hand, state.dealer));
  const dealerBlackjack = isTwentyOne(state.dealer);
  const insuranceBack = dealerBlackjack ? state.insurance * 3 : 0;
  const returned = hands.reduce((sum, hand) => sum + hand.returned, 0) + insuranceBack;
  const staked = hands.reduce((sum, hand) => sum + hand.bet, 0) + state.insurance;

  const dealerTotal = handValue(state.dealer).total;
  let message = `Dealer has ${dealerTotal}.`;
  if (dealerBlackjack) message = 'Dealer has blackjack.';
  else if (dealerTotal > 21) message = `Dealer busts with ${dealerTotal}.`;
  else if (hands.every((hand) => hand.outcome === 'surrender')) message = 'Half your bet is returned.';
  if (state.insurance > 0) message += dealerBlackjack ? ' Insurance pays 2 to 1.' : ' Insurance lost.';

  return {
    ...state,
    hands,
    dealerHoleHidden: false,
    phase: 'settled',
    net: returned - staked,
    bankroll: state.bankroll + returned,
    message,
  };
}

function freshShoe(): Card[] {
  return shuffle(Array.from({ length: DECKS }, () => createDeck()).flat());
}
