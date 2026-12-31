import type { Game } from '@/lib/wallet/api';
import { BaccaratLogo, BingoLogo, BlackjackLogo, CrapsLogo, PokerLogo, RouletteLogo, SlotsLogo } from './GameLogos';

/** How a game is shown in lists about the player's money. */
export const GAMES: Record<Game, { name: string; Logo: typeof PokerLogo }> = {
  poker: { name: 'Texas Hold’em', Logo: PokerLogo },
  blackjack: { name: 'Blackjack', Logo: BlackjackLogo },
  baccarat: { name: 'Baccarat', Logo: BaccaratLogo },
  roulette: { name: 'Roulette', Logo: RouletteLogo },
  craps: { name: 'Craps', Logo: CrapsLogo },
  slots: { name: 'Slots', Logo: SlotsLogo },
  bingo: { name: 'Bingo', Logo: BingoLogo },
};
