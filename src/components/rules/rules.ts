import { MIN_BET as BACCARAT_MIN } from '@/lib/baccarat/engine';
import { MIN_BET as BLACKJACK_MIN } from '@/lib/blackjack/engine';
import { formatMoney } from '@/lib/poker/format';
import { BUY_IN, HANDS_PER_LEVEL } from '@/lib/poker/gameEngine';
import { PRIZES } from '@/lib/poker/icm';
import { MIN_BET as ROULETTE_MIN } from '@/lib/roulette/engine';
import { BETS, FREE_MULTIPLIER, FREE_SPINS, LINES } from '@/lib/slots/engine';

export interface RulesSection {
  title: string;
  points?: string[];
  /** Two columns: a name and what it means or pays. */
  rows?: [string, string][];
  /** Only useful with a keyboard, so hidden on touch screens. */
  keyboard?: boolean;
}

export type RulesId = 'poker' | 'blackjack' | 'baccarat' | 'roulette' | 'slots';

/** What the engines in src/lib really do. Change the text along with them. */
export const RULES: Record<RulesId, { title: string; goal: string; sections: RulesSection[] }> = {
  poker: {
    title: 'Texas Hold’em',
    goal: 'Win chips until everyone else is out. The longer you last, the bigger your prize.',
    sections: [
      {
        title: 'The tournament',
        points: [
          `Entry costs ${formatMoney(BUY_IN)} and gives you ${BUY_IN.toLocaleString('en-US')} chips. You play eight bots.`,
          `Lose all your chips and you are out. All nine places are paid, from ${formatMoney(PRIZES[0])} for first to ${formatMoney(PRIZES[PRIZES.length - 1])} for ninth.`,
          `The blinds go up every ${HANDS_PER_LEVEL} hands.`,
          'Starting a new game while you are still in gives up your entry fee.',
        ],
      },
      {
        title: 'A hand',
        points: [
          'Everyone gets two private cards. The two players after the dealer button post the small and big blind.',
          'Five shared cards follow: three on the flop, one on the turn and one on the river, with a round of betting before the flop and after each step.',
          'On your turn you can fold, check when there is nothing to call, call, raise any amount from the minimum, or go all in.',
          'Best five cards out of your two and the five shared ones win the pot. If everyone else folds, you win without showing.',
        ],
      },
      {
        title: 'Hands, best first',
        rows: [
          ['Royal flush', '10 to ace, one suit'],
          ['Straight flush', 'Five in a row, one suit'],
          ['Four of a kind', 'Four of one rank'],
          ['Full house', 'Three of a kind and a pair'],
          ['Flush', 'Five of one suit'],
          ['Straight', 'Five in a row'],
          ['Three of a kind', 'Three of one rank'],
          ['Two pair', 'Two different pairs'],
          ['Pair', 'Two of one rank'],
          ['High card', 'None of these'],
        ],
      },
      {
        title: 'Nit game',
        points: [
          'The player who has gone the most hands without choosing to put chips in is marked NIT. Posting a blind does not count as playing.',
          'When the nit finally calls or raises, they pay one big blind to each opponent.',
        ],
      },
      {
        title: 'Keys',
        keyboard: true,
        rows: [
          ['Space or Enter', 'Deal the next hand'],
          ['F', 'Fold'],
          ['C', 'Check or call'],
          ['R', 'Raise to the amount shown'],
          ['2 or 3', 'Raise 2x or 3x'],
          ['A twice', 'All in'],
        ],
      },
    ],
  },
  blackjack: {
    title: 'Blackjack',
    goal: 'Get closer to 21 than the dealer without going over.',
    sections: [
      {
        title: 'Card values',
        rows: [
          ['2 to 10', 'Their number'],
          ['J, Q, K', '10'],
          ['Ace', '11, or 1 if 11 would go over 21'],
        ],
      },
      {
        title: 'Your moves',
        rows: [
          ['Hit', 'Take a card'],
          ['Stand', 'Keep your hand'],
          ['Double', 'Double the bet and take exactly one card. First two cards only'],
          ['Split', 'Two cards of equal value become two hands, each with its own bet. Up to four hands'],
          ['Surrender', 'Give up and get half your bet back. First two cards only, not after a split'],
        ],
      },
      {
        title: 'Good to know',
        points: [
          `The smallest bet is ${BLACKJACK_MIN}. The game uses six decks.`,
          'Go over 21 and you lose at once, whatever the dealer does.',
          'The dealer draws up to 16 and stands on every 17.',
          'Split aces get one card each. A 21 made after a split is not a blackjack.',
          'When the dealer shows an ace you can insure for half your bet, in case the dealer has blackjack.',
        ],
      },
      {
        title: 'Pays',
        rows: [
          ['Win', '1 to 1'],
          ['Blackjack: an ace and a ten-value card', '3 to 2'],
          ['Insurance', '2 to 1'],
          ['Same total as the dealer', 'Your bet back'],
        ],
      },
      {
        title: 'Keys',
        keyboard: true,
        rows: [
          ['H', 'Hit'],
          ['S', 'Stand'],
          ['D', 'Double'],
          ['P', 'Split'],
          ['R', 'Surrender'],
        ],
      },
    ],
  },
  baccarat: {
    title: 'Baccarat',
    goal: 'Guess which hand, Player or Banker, ends closer to 9. You bet on either one: Player is not “you”.',
    sections: [
      {
        title: 'Counting',
        points: [
          'Aces count 1, cards 2 to 9 their number, and 10, J, Q, K count 0.',
          'Only the last digit of the total counts: 7 and 8 make 15, which is 5.',
        ],
      },
      {
        title: 'A round',
        points: [
          `Pick a chip and tap one or more spots. The smallest bet is ${BACCARAT_MIN}.`,
          'Both hands get two cards. If either has 8 or 9, the round ends there.',
          'Otherwise Player draws a third card on 0 to 5 and stands on 6 or 7.',
          'Banker then draws or stands by a fixed table, so there is nothing to decide.',
        ],
      },
      {
        title: 'Pays',
        rows: [
          ['Player', '1 to 1'],
          ['Banker', '1 to 1, or 1 to 2 when it wins with 6'],
          ['Tie', '8 to 1'],
          ['Player pair or Banker pair', '11 to 1 if the first two cards match in rank'],
        ],
      },
      {
        title: 'Good to know',
        points: [
          'On a tie, bets on Player and Banker are returned.',
          'The board above the table shows past rounds: blue for Player, red for Banker, a green stroke for a tie. Each new column is a change of winner.',
        ],
      },
    ],
  },
  roulette: {
    title: 'Roulette',
    goal: 'Guess where the ball lands: one of 37 pockets, numbered 0 to 36.',
    sections: [
      {
        title: 'A round',
        points: [
          `Pick a chip and tap the table, as many spots as you like. The smallest total is ${ROULETTE_MIN}.`,
          'Tap a line or a corner between numbers to cover all the numbers it touches.',
          'Tap the outer edge of a row for its three numbers, or the edge between two rows for all six.',
          'Press Spin. The table marks the winning number and every bet that covers it.',
        ],
      },
      {
        title: 'Pays',
        rows: [
          ['One number', '35 to 1'],
          ['Two numbers (split)', '17 to 1'],
          ['Three numbers (street or trio)', '11 to 1'],
          ['Four numbers (corner)', '8 to 1'],
          ['Six numbers (two streets)', '5 to 1'],
          ['Dozen or column', '2 to 1'],
          ['Red, black, even, odd, 1 to 18, 19 to 36', '1 to 1'],
        ],
      },
      {
        title: 'Good to know',
        points: ['Zero is neither red nor black, even nor odd. When it comes up, those bets, dozens and columns all lose.'],
      },
    ],
  },
  slots: {
    title: 'Slots',
    goal: 'Line up three or more of the same symbol, starting from the left reel.',
    sections: [
      {
        title: 'A spin',
        points: [
          `Pick a bet from ${BETS[0]} to ${BETS[BETS.length - 1]}. It is spread over all ${LINES.length} lines.`,
          'Press Spin or pull the lever. Press again to stop the reels early.',
          'A line pays when its symbols match on 3, 4 or 5 reels in a row from the left. Several lines can win at once.',
        ],
      },
      {
        title: 'Special symbols',
        rows: [
          ['Wild', 'Stands in for any symbol except the bonus chip. Only on the middle three reels'],
          ['Bonus chip', `Three or more anywhere pay out and give ${FREE_SPINS} free spins`],
        ],
      },
      {
        title: 'Free spins',
        points: [
          `They cost nothing, and every win pays ${FREE_MULTIPLIER} times as much.`,
          `Three more bonus chips add ${FREE_SPINS} more.`,
        ],
      },
      { title: 'Good to know', points: ['Open Pays, next to this button, to see every prize and the shape of each line.'] },
      { title: 'Keys', keyboard: true, rows: [['Space or Enter', 'Spin or stop']] },
    ],
  },
};
