import { totalBet as rouletteTotal } from '@/lib/roulette/engine';
import { playSound, stopSounds, type Sound } from '@/lib/sound';
import type { Game } from '@/lib/wallet/api';
import { useBaccaratStore } from './baccaratStore';
import { useBingoStore } from './bingoStore';
import { useBlackjackStore } from './blackjackStore';
import { useCrapsStore } from './crapsStore';
import { usePokerStore } from './pokerStore';
import { useRouletteStore } from './rouletteStore';
import { useSlotsStore } from './slotsStore';
import { useSoundStore } from './soundStore';

/** Between two cards that come at once. */
const CARD_GAP = 110;
/** A win this many times the bet gets the long version. */
const BIG = 10;

type Play = (sound: Sound, delayMs?: number) => void;
type Watch = (play: Play) => () => void;

function outcome(play: Play, net: number, bet: number, delay = 0) {
  if (net > 0) play(net >= bet * BIG ? 'bigWin' : 'win', delay);
  else play(net < 0 ? 'lose' : 'push', delay);
}

function cards(play: Play, count: number) {
  for (let i = 0; i < count; i++) play('card', i * CARD_GAP);
}

/** Each compares a table before and after a move, and plays what could be heard in between. */
const TABLES: Record<Game, Watch> = {
  roulette: (play) =>
    useRouletteStore.subscribe((now, was) => {
      if (now.game === was.game) {
        if (now.placed.length !== was.placed.length) play(now.placed.length > was.placed.length ? 'chip' : 'chipBack');
      } else if (now.game.phase === 'spinning' && was.game.phase !== 'spinning') {
        play('wheel');
      } else if (now.game.phase === 'settled' && was.game.phase === 'spinning') {
        stopSounds();
        outcome(play, now.game.net, rouletteTotal(now.game.bets));
      }
    }),

  craps: (play) =>
    useCrapsStore.subscribe((now, was) => {
      if (now.game === was.game) return;
      if (now.game.rolling && !was.game.rolling) {
        play('dice');
      } else if (was.game.rolling && !now.game.rolling) {
        // Most rolls decide nothing.
        const lost = Object.values(now.game.results).reduce((sum, result) => sum - Math.min(0, result), 0);
        if (Object.keys(now.game.results).length > 0) outcome(play, now.game.net, Math.max(lost, now.chip));
      } else {
        const onTable = (bets: typeof now.game.bets) => Object.values(bets).reduce((sum, bet) => sum + bet, 0);
        const change = onTable(now.game.bets) - onTable(was.game.bets);
        if (change !== 0) play(change > 0 ? 'chip' : 'chipBack');
      }
    }),

  baccarat: (play) =>
    useBaccaratStore.subscribe((now, was) => {
      if (now.game === was.game) {
        if (now.placed.length !== was.placed.length) play(now.placed.length > was.placed.length ? 'chip' : 'chipBack');
        return;
      }
      if (now.game.phase === 'betting') return;
      // A new coup starts from an empty table.
      const before = now.game.round === was.game.round ? was.game.player.length + was.game.banker.length : 0;
      cards(play, now.game.player.length + now.game.banker.length - before);
      if (now.game.turned > was.game.turned) play('flip');
      if (now.game.phase === 'settled' && was.game.phase !== 'settled') {
        const { player, banker, tie } = now.game.bets;
        outcome(play, now.game.net, player + banker + tie, 250);
      }
    }),

  blackjack: (play) =>
    useBlackjackStore.subscribe((now, was) => {
      if (now.wager !== was.wager) play(now.wager > was.wager ? 'chip' : 'chipBack');
      if (now.game === was.game || now.game.phase === 'betting') return;
      const same = now.game.round === was.game.round;
      const dealt = (game: typeof now.game) => game.dealer.length + game.hands.reduce((sum, hand) => sum + hand.cards.length, 0);
      const staked = (game: typeof now.game) => game.insurance + game.hands.reduce((sum, hand) => sum + hand.bet, 0);
      if (same && staked(now.game) > staked(was.game)) play('chips');
      cards(play, dealt(now.game) - (same ? dealt(was.game) : 0));
      if (same && was.game.dealerHoleHidden && !now.game.dealerHoleHidden) play('flip');
      if (now.game.phase === 'settled' && was.game.phase !== 'settled') {
        outcome(play, now.game.net, staked(now.game), same ? 250 : 600);
      }
    }),

  slots: (play) =>
    useSlotsStore.subscribe((now, was) => {
      if (now.game.bet !== was.game.bet) play('chip');
      if (now.game.spinning && !was.game.spinning) {
        // Without motion the result is there almost at once.
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) play('reels');
      } else if (was.game.spinning && !now.game.spinning) {
        // Losing is the usual thing here, and better left alone.
        if (now.game.freeLeft > was.game.freeLeft || now.game.payout >= now.game.bet * BIG) play('bigWin');
        else if (now.game.payout > 0) play('win');
      }
    }),

  bingo: (play) =>
    useBingoStore.subscribe((now, was) => {
      if (now.count !== was.count || now.chip !== was.chip) play('chip');
      if (now.game === was.game) return;
      if (now.game.phase === 'drawing' && now.game.shown > 0 && now.game.shown !== was.game.shown) play('ball');
      if (now.game.phase === 'done' && was.game.phase === 'drawing') {
        outcome(play, now.game.net, now.game.stake * now.game.cards.length);
      } else if (now.game.cards !== was.game.cards) {
        play('card');
      }
    }),

  poker: (play) =>
    usePokerStore.subscribe(({ game: now }, { game: was }) => {
      if (now === was) return;
      if (now.handNumber === 0) return;
      if (now.handNumber !== was.handNumber) {
        cards(play, Math.min(6, now.players.filter((p) => p.holeCards.length > 0).length));
      } else if (now.history.length > was.history.length) {
        const { kind, paid } = now.history[now.history.length - 1];
        if (kind === 'fold') play('fold');
        else if (kind === 'check') play('check');
        else play(paid >= now.bigBlind * 8 ? 'chips' : 'chip');
      }
      const board = now.handNumber === was.handNumber ? now.communityCards.length - was.communityCards.length : 0;
      for (let i = 0; i < board; i++) play('flip', 180 + i * CARD_GAP);

      const you = now.players.find((p) => p.isHuman);
      const place = now.finishes.find((f) => f.playerId === you?.id)?.place;
      if (now.isHandOver && !was.isHandOver) {
        const won = now.winners.some((w) => w.playerId === you?.id);
        if (place === 1) play('bigWin', 400);
        else if (won) play('win', 400);
        else if (place !== undefined && !was.finishes.some((f) => f.playerId === you?.id)) play('lose', 400);
        else play('chips', 400);
      } else if (now.waitingForHuman && !was.waitingForHuman) {
        play('turn', now.handNumber !== was.handNumber ? 700 : 300);
      }
    }),
};

/** Lets a table be heard until the returned function is called. */
export function hearTable(game: Game): () => void {
  const timers = new Set<number>();
  const play: Play = (sound, delay = 0) => {
    if (!useSoundStore.getState().on) return;
    if (delay === 0) {
      playSound(sound);
      return;
    }
    const timer = window.setTimeout(() => {
      timers.delete(timer);
      if (useSoundStore.getState().on) playSound(sound);
    }, delay);
    timers.add(timer);
  };
  const leave = TABLES[game](play);
  return () => {
    leave();
    timers.forEach((timer) => window.clearTimeout(timer));
    stopSounds();
  };
}
