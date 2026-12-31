import type { ActionResult, Card, GameState, Player, Street, TableAction } from './types';
import { BOT_NAMES } from './types';
import { createDeck } from './deck';
import { formatChips, formatMoney, formatPlace } from './format';
import { evaluateHand } from './handEvaluator';
import { PRIZES, settleFinishes } from './icm';
import { emptyReads, noteAction } from './reads';

/** Money it costs to enter. Every player gets the same number of chips for it. */
export const BUY_IN = 10_000;
const STARTING_CHIPS = BUY_IN;
/** Blinds go up one level every this many hands. */
export const HANDS_PER_LEVEL = 20;

const BLIND_LEVELS: ReadonlyArray<readonly [number, number]> = [
  [100, 200],
  [150, 300],
  [200, 400],
  [300, 600],
  [400, 800],
  [500, 1000],
  [600, 1200],
  [800, 1600],
  [1000, 2000],
  [1500, 3000],
  [2000, 4000],
  [3000, 6000],
  [5000, 10000],
];

/** Hands until the blinds go up (1 = next hand), or null at the top level. */
export function handsToNextLevel(state: GameState): number | null {
  if (state.blindLevel >= BLIND_LEVELS.length - 1) return null;
  return (state.blindLevel + 1) * HANDS_PER_LEVEL + 1 - Math.max(1, state.handNumber);
}

function nextOccupied(players: Player[], from: number, pred?: (p: Player) => boolean): number {
  const n = players.length;
  for (let i = 1; i <= n; i++) {
    const idx = (from + i) % n;
    const p = players[idx];
    if (p.chips > 0 || p.betThisStreet > 0) {
      if (!pred || pred(p)) return idx;
    }
  }
  return from;
}

function nextToAct(players: Player[], from: number): number {
  return nextOccupied(players, from, (p) => !p.isFolded && !p.isAllIn && p.chips > 0);
}

function canStillAct(players: Player[]): Player[] {
  return players.filter((p) => !p.isFolded && !p.isAllIn && p.chips > 0);
}

function bettingComplete(state: GameState): boolean {
  const active = canStillAct(state.players);
  if (active.length === 0) return true;
  // All active players have matched current bet and acted (or checked around)
  return active.every(
    (p) => p.hasActed && p.betThisStreet === state.currentBet,
  );
}

function onlyOneLeft(players: Player[]): boolean {
  return players.filter((p) => !p.isFolded).length <= 1;
}

export function createInitialState(): GameState {
  const players: Player[] = [
    {
      id: 0,
      name: 'You',
      chips: STARTING_CHIPS,
      holeCards: [],
      isHuman: true,
      isFolded: false,
      isAllIn: false,
      betThisStreet: 0,
      totalBet: 0,
      hasActed: false,
      handsIdle: 0,
      enteredPot: false,
    },
    ...BOT_NAMES.map((name, i) => ({
      id: i + 1,
      name,
      chips: STARTING_CHIPS,
      holeCards: [] as Card[],
      isHuman: false,
      isFolded: false,
      isAllIn: false,
      betThisStreet: 0,
      totalBet: 0,
      hasActed: false,
      handsIdle: 0,
      enteredPot: false,
    })),
  ];

  const [smallBlind, bigBlind] = BLIND_LEVELS[0];
  return {
    players,
    communityCards: [],
    deck: [],
    pot: 0,
    sidePots: [],
    street: 'preflop',
    dealerIndex: 0,
    currentPlayerIndex: 0,
    currentBet: 0,
    minRaise: bigBlind,
    smallBlind,
    bigBlind,
    blindLevel: 0,
    handNumber: 0,
    winners: [],
    lastAction: 'Nit game: the tightest player pays one big blind to each opponent when they finally play.',
    isHandOver: true,
    waitingForHuman: false,
    runout: false,
    history: [],
    nitId: null,
    reads: emptyReads(),
    notes: emptyReads(),
    prizes: PRIZES,
    finishes: [],
  };
}

function resetPlayerForHand(p: Player): Player {
  return {
    ...p,
    holeCards: [],
    isFolded: p.chips <= 0,
    isAllIn: false,
    betThisStreet: 0,
    totalBet: 0,
    hasActed: false,
    enteredPot: false,
  };
}

export function startNewHand(prev: GameState): GameState {
  const withChips = prev.players.filter((p) => p.chips > 0);
  if (withChips.length < 2) {
    return {
      ...prev,
      lastAction: 'Game over — not enough players with chips.',
      isHandOver: true,
      waitingForHuman: false,
    };
  }

  let dealerIndex = nextOccupied(prev.players, prev.dealerIndex, (p) => p.chips > 0);
  // If first hand, keep rotating from previous
  if (prev.handNumber === 0) {
    dealerIndex = prev.players.findIndex((p) => p.chips > 0);
  }

  const blindLevel = Math.min(
    Math.floor(prev.handNumber / HANDS_PER_LEVEL),
    BLIND_LEVELS.length - 1,
  );
  const [smallBlind, bigBlind] = BLIND_LEVELS[blindLevel];
  const blindsNote =
    blindLevel > prev.blindLevel
      ? `Blinds up to ${formatChips(smallBlind)}/${formatChips(bigBlind)}. `
      : '';

  let players = prev.players.map(resetPlayerForHand);
  let deck = createDeck();

  // Deal 2 hole cards each
  for (let round = 0; round < 2; round++) {
    for (let i = 0; i < players.length; i++) {
      const idx = (dealerIndex + 1 + i) % players.length;
      if (players[idx].chips > 0 && !players[idx].isFolded) {
        players[idx] = {
          ...players[idx],
          holeCards: [...players[idx].holeCards, deck[0]],
        };
        deck = deck.slice(1);
      }
    }
  }

  // Heads-up the button posts the small blind and acts first preflop.
  const sbIdx =
    withChips.length === 2
      ? dealerIndex
      : nextOccupied(players, dealerIndex, (p) => p.chips > 0 && !p.isFolded);
  const bbIdx = nextOccupied(players, sbIdx, (p) => p.chips > 0 && !p.isFolded);

  let pot = 0;
  const postBlind = (idx: number, amount: number) => {
    const pay = Math.min(amount, players[idx].chips);
    players[idx] = {
      ...players[idx],
      chips: players[idx].chips - pay,
      betThisStreet: pay,
      totalBet: pay,
      isAllIn: players[idx].chips - pay === 0,
    };
    pot += pay;
  };

  postBlind(sbIdx, smallBlind);
  postBlind(bbIdx, bigBlind);

  const currentBet = Math.max(
    players[sbIdx].betThisStreet,
    players[bbIdx].betThisStreet,
  );

  // First to act preflop: left of BB
  let currentPlayerIndex = nextToAct(players, bbIdx);

  const state: GameState = {
    ...prev,
    players,
    communityCards: [],
    deck,
    pot,
    sidePots: [],
    street: 'preflop',
    dealerIndex,
    currentPlayerIndex,
    currentBet,
    smallBlind,
    bigBlind,
    blindLevel,
    minRaise: bigBlind,
    handNumber: prev.handNumber + 1,
    reads: prev.notes ?? emptyReads(),
    winners: [],
    lastAction: `Hand #${prev.handNumber + 1} — blinds posted.`,
    isHandOver: false,
    waitingForHuman: false,
    runout: false,
    history: [],
  };

  // If everyone all-in after blinds somehow
  if (bettingComplete(state) || onlyOneLeft(players)) {
    return advanceStreet(state);
  }

  const cur = state.players[state.currentPlayerIndex];
  return {
    ...state,
    waitingForHuman: cur.isHuman,
    lastAction: `${blindsNote}${cur.isHuman ? 'Your turn.' : `${cur.name} is thinking...`}`,
  };
}

export function applyAction(state: GameState, action: ActionResult): GameState {
  if (state.isHandOver) return state;
  const idx = state.currentPlayerIndex;
  let players = state.players.map((p) => ({ ...p }));
  const me = players[idx];
  if (me.isFolded || me.isAllIn) return state;

  let pot = state.pot;
  let currentBet = state.currentBet;
  let minRaise = state.minRaise;
  let lastAction = '';

  let nitNote = '';
  const catchNit = () => {
    if (me.enteredPot) return;
    me.enteredPot = true;
    if (state.nitId !== me.id) return;
    const seated = players.filter((p) => p.id !== me.id && (p.chips > 0 || p.holeCards.length > 0));
    const each = state.bigBlind;
    const paid = Math.min(me.chips, each * seated.length);
    me.chips -= paid;
    let share = seated.length > 0 ? Math.floor(paid / seated.length) : 0;
    let remainder = paid - share * seated.length;
    for (const other of seated) {
      const bonus = remainder > 0 ? 1 : 0;
      remainder -= bonus;
      const at = players.findIndex((p) => p.id === other.id);
      players[at] = { ...players[at], chips: players[at].chips + share + bonus };
    }
    if (paid > 0) {
      nitNote = ` Nit game: ${me.name} pays ${formatChips(paid)} (${formatChips(each)} each).`;
    }
  };

  const putChips = (amount: number) => {
    if (amount > 0) catchNit();
    const pay = Math.min(amount, me.chips);
    me.chips -= pay;
    me.betThisStreet += pay;
    me.totalBet += pay;
    pot += pay;
    if (me.chips === 0) me.isAllIn = true;
    return pay;
  };

  switch (action.type) {
    case 'fold':
      me.isFolded = true;
      lastAction = `${me.name} folds.`;
      break;
    case 'check':
      if (currentBet !== me.betThisStreet) {
        // Illegal — treat as call
        const call = currentBet - me.betThisStreet;
        putChips(call);
        lastAction = `${me.name} calls ${formatChips(call)}.`;
      } else {
        lastAction = `${me.name} checks.`;
      }
      break;
    case 'call': {
      const call = currentBet - me.betThisStreet;
      const paid = putChips(call);
      lastAction = me.isAllIn
        ? `${me.name} calls all-in (${formatChips(paid)}).`
        : `${me.name} calls ${formatChips(paid)}.`;
      break;
    }
    case 'bet':
    case 'raise':
    case 'all-in': {
      let totalWanted = action.amount ?? me.chips;
      // amount is chips to put in this action (additional)
      if (action.type === 'all-in') totalWanted = me.chips;

      const additional = Math.min(totalWanted, me.chips);
      const prevBet = me.betThisStreet;
      putChips(additional);
      const raiseBy = me.betThisStreet - currentBet;

      if (me.betThisStreet > currentBet) {
        const isFullRaise = raiseBy >= minRaise;
        currentBet = me.betThisStreet;
        if (isFullRaise) {
          minRaise = Math.max(minRaise, raiseBy);
          // Full raise re-opens action
          players = players.map((p, i) =>
            i === idx || p.isFolded || p.isAllIn
              ? p
              : { ...p, hasActed: false },
          );
          players[idx] = me;
        }
        // Short all-in raises the call amount but does not reopen
        lastAction = me.isAllIn
          ? `${me.name} shoves all-in (${formatChips(me.betThisStreet)})!`
          : `${me.name} raises to ${formatChips(me.betThisStreet)}.`;
      } else {
        lastAction = `${me.name} calls ${formatChips(me.betThisStreet - prevBet)}.`;
      }
      break;
    }
  }

  me.hasActed = true;
  players[idx] = me;
  if (nitNote) lastAction += nitNote;

  const beforeBet = state.players[idx].betThisStreet;
  const kind: TableAction['kind'] = me.isFolded
    ? 'fold'
    : me.betThisStreet > state.currentBet
      ? state.currentBet === 0
        ? 'bet'
        : 'raise'
      : me.betThisStreet > beforeBet
        ? 'call'
        : 'check';

  const entry: TableAction = {
    playerId: me.id,
    street: state.street,
    kind,
    to: me.betThisStreet,
    paid: me.betThisStreet - beforeBet,
    facing: Math.max(0, state.currentBet - beforeBet),
    pot: state.pot,
  };

  let next: GameState = {
    ...state,
    notes: noteAction(state, state.players[idx], entry),
    players,
    pot,
    runout: false,
    currentBet,
    minRaise,
    lastAction,
    waitingForHuman: false,
    history: [...(state.history ?? []), entry],
  };

  if (onlyOneLeft(players)) {
    return awardPotToLastPlayer(next);
  }

  if (bettingComplete(next)) {
    return advanceStreet(next);
  }

  const nextIdx = nextToAct(players, idx);
  const nextPlayer = players[nextIdx];
  return {
    ...next,
    currentPlayerIndex: nextIdx,
    waitingForHuman: nextPlayer.isHuman,
    lastAction: nextPlayer.isHuman
      ? `${lastAction} Your turn.`
      : `${lastAction} ${nextPlayer.name} is thinking...`,
  };
}

function resetStreetBets(players: Player[]): Player[] {
  return players.map((p) => ({
    ...p,
    betThisStreet: 0,
    hasActed: false,
  }));
}

function dealCommunity(state: GameState, count: number): { cards: Card[]; deck: Card[] } {
  let deck = [...state.deck];
  // Burn one
  deck = deck.slice(1);
  const cards = deck.slice(0, count);
  deck = deck.slice(count);
  return { cards: [...state.communityCards, ...cards], deck };
}

function advanceStreet(state: GameState): GameState {
  const alive = state.players.filter((p) => !p.isFolded);
  if (alive.length <= 1) return awardPotToLastPlayer(state);

  let street: Street = state.street;
  let communityCards = state.communityCards;
  let deck = state.deck;

  if (state.street === 'preflop') {
    street = 'flop';
    const dealt = dealCommunity({ ...state, deck }, 3);
    communityCards = dealt.cards;
    deck = dealt.deck;
  } else if (state.street === 'flop') {
    street = 'turn';
    const dealt = dealCommunity({ ...state, deck }, 1);
    communityCards = dealt.cards;
    deck = dealt.deck;
  } else if (state.street === 'turn') {
    street = 'river';
    const dealt = dealCommunity({ ...state, deck }, 1);
    communityCards = dealt.cards;
    deck = dealt.deck;
  } else if (state.street === 'river') {
    return showdown(state);
  }

  const next: GameState = {
    ...state,
    street,
    communityCards,
    deck,
    currentBet: 0,
    minRaise: state.bigBlind,
    players: resetStreetBets(state.players),
    runout: false,
  };

  // Nobody left to bet: hold this street, then reveal the next one.
  if (canStillAct(next.players).length <= 1) {
    return {
      ...next,
      runout: true,
      waitingForHuman: false,
      lastAction: `All-in. ${streetLabel(street)}.`,
    };
  }

  const first = nextToAct(next.players, next.dealerIndex);
  const cur = next.players[first];

  return {
    ...next,
    currentPlayerIndex: first,
    waitingForHuman: cur.isHuman,
    lastAction: `${streetLabel(street)} dealt. ${cur.isHuman ? 'Your turn.' : cur.name + ' is thinking...'}`,
  };
}

export function resumeRunout(state: GameState): GameState {
  if (state.isHandOver || !state.runout) return state;
  if (onlyOneLeft(state.players)) return awardPotToLastPlayer(state);
  if (state.communityCards.length >= 5) return showdown(state);
  return advanceStreet(state);
}

function streetLabel(s: Street): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function recordBusts(before: GameState): GameState {
  const state: GameState = { ...before, finishes: settleFinishes(before) };
  const busted = state.players.filter((p) => p.chips <= 0 && p.totalBet > 0);
  if (busted.length === 0) return state;

  const names = busted.map((p) => p.name);
  const finish = state.finishes.find((f) => f.playerId === busted[0].id);
  const result =
    busted.length === 1 && finish
      ? ` in ${formatPlace(finish.place)} for ${formatMoney(finish.prize)}`
      : '';
  const who =
    names.length === 1
      ? names[0] === 'You'
        ? 'You are out'
        : `${names[0]} is out`
      : `${names.length === 2 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`} are out`;

  return { ...state, lastAction: `${state.lastAction} ${who}${result}.` };
}

function settleNit(state: GameState): GameState {
  const players = state.players.map((p) => {
    const inHand = p.holeCards.length > 0 || p.totalBet > 0;
    if (!inHand) return p;
    const idle = p.handsIdle ?? 0;
    return { ...p, handsIdle: p.enteredPot ? 0 : idle + 1 };
  });
  const live = players.filter((p) => p.chips > 0);
  const longest = live.reduce((max, p) => Math.max(max, p.handsIdle ?? 0), 0);
  let nitId: number | null = null;
  if (longest > 0) {
    const tied = live.filter((p) => (p.handsIdle ?? 0) === longest);
    nitId = (tied.find((p) => p.id === state.nitId) ?? tied[0]).id;
  }
  return { ...state, players, nitId };
}

function awardPotToLastPlayer(state: GameState): GameState {
  const winner = state.players.find((p) => !p.isFolded);
  if (!winner) return { ...state, isHandOver: true };

  const players = state.players.map((p) =>
    p.id === winner.id ? { ...p, chips: p.chips + state.pot } : p,
  );

  return settleNit(recordBusts({
    ...state,
    players,
    pot: 0,
    winners: [{ playerId: winner.id, amount: state.pot }],
    lastAction: `${winner.name} wins ${formatChips(state.pot)} (everyone folded).`,
    isHandOver: true,
    waitingForHuman: false,
    runout: false,
    street: 'showdown',
  }));
}

function showdown(state: GameState): GameState {
  const contenders = state.players.filter((p) => !p.isFolded);
  const evaluated = contenders.map((p) => ({
    player: p,
    hand: evaluateHand([...p.holeCards, ...state.communityCards]),
  }));

  // Simple pot: all chips already in pot; handle side pots by contribution
  const contributions = state.players.map((p) => ({ id: p.id, paid: p.totalBet }));
  const levels = [...new Set(contributions.map((c) => c.paid).filter((x) => x > 0))].sort(
    (a, b) => a - b,
  );

  let players = state.players.map((p) => ({ ...p }));
  const winners: GameState['winners'] = [];
  let remainingPotDesc = '';

  let prevLevel = 0;
  let refunded = 0;
  for (const level of levels) {
    const layerAmount = level - prevLevel;
    const eligibleIds = contributions.filter((c) => c.paid >= level).map((c) => c.id);
    // Each eligible player contributed `layerAmount` for this layer... but folded players
    // who paid also contribute. Count how many paid at least this level.
    const payers = contributions.filter((c) => c.paid >= level).length;
    const potLayer = layerAmount * payers;

    const eligibleEvals = evaluated.filter((e) => eligibleIds.includes(e.player.id));
    if (eligibleEvals.length === 0 || potLayer <= 0) {
      prevLevel = level;
      continue;
    }

    // Chips nobody matched go back to the bettor. That is not a pot won.
    if (payers === 1) {
      const pi = players.findIndex((p) => p.id === eligibleIds[0]);
      players[pi] = { ...players[pi], chips: players[pi].chips + potLayer };
      refunded += potLayer;
      prevLevel = level;
      continue;
    }

    const bestScore = Math.max(...eligibleEvals.map((e) => e.hand.score));
    const layerWinners = eligibleEvals.filter((e) => e.hand.score === bestScore);
    const share = Math.floor(potLayer / layerWinners.length);
    let remainder = potLayer - share * layerWinners.length;

    for (const w of layerWinners) {
      const extra = remainder > 0 ? 1 : 0;
      remainder -= extra;
      const amount = share + extra;
      const pi = players.findIndex((p) => p.id === w.player.id);
      players[pi] = { ...players[pi], chips: players[pi].chips + amount };
      const existing = winners.find((x) => x.playerId === w.player.id);
      if (existing) existing.amount += amount;
      else
        winners.push({
          playerId: w.player.id,
          amount,
          handName: w.hand.name,
          cards: w.hand.cards,
        });
    }
    prevLevel = level;
  }

  // Any chips that weren't distributed (rounding) — shouldn't happen often
  const distributed = refunded + winners.reduce((s, w) => s + w.amount, 0);
  if (distributed < state.pot && winners.length > 0) {
    const pi = players.findIndex((p) => p.id === winners[0].playerId);
    players[pi] = { ...players[pi], chips: players[pi].chips + (state.pot - distributed) };
    winners[0].amount += state.pot - distributed;
  }

  const winnerText = winners
    .map((w) => {
      const name = players.find((p) => p.id === w.playerId)?.name;
      return `${name} wins ${formatChips(w.amount)}${w.handName ? ` with ${w.handName}` : ''}`;
    })
    .join('; ');

  remainingPotDesc = winnerText;

  return settleNit(recordBusts({
    ...state,
    players,
    pot: 0,
    winners,
    lastAction: `Showdown — ${remainingPotDesc}.`,
    isHandOver: true,
    waitingForHuman: false,
    runout: false,
    street: 'showdown',
  }));
}

export function getCallAmount(state: GameState): number {
  const me = state.players[state.currentPlayerIndex];
  return Math.min(state.currentBet - me.betThisStreet, me.chips);
}

export function getMinRaiseTotal(state: GameState): number {
  const me = state.players[state.currentPlayerIndex];
  return state.currentBet + state.minRaise - me.betThisStreet;
}

export function humanCanCheck(state: GameState): boolean {
  const me = state.players[state.currentPlayerIndex];
  return me.isHuman && state.currentBet === me.betThisStreet;
}

const ROLES_BY_COUNT: Record<number, string[]> = {
  2: ['BTN', 'BB'],
  3: ['BTN', 'SB', 'BB'],
  4: ['BTN', 'SB', 'BB', 'UTG'],
  5: ['BTN', 'SB', 'BB', 'UTG', 'CO'],
  6: ['BTN', 'SB', 'BB', 'UTG', 'HJ', 'CO'],
  7: ['BTN', 'SB', 'BB', 'UTG', 'MP', 'HJ', 'CO'],
  8: ['BTN', 'SB', 'BB', 'UTG', 'UTG+1', 'MP', 'HJ', 'CO'],
  9: ['BTN', 'SB', 'BB', 'UTG', 'UTG+1', 'MP', 'LJ', 'HJ', 'CO'],
};

/** Seat label for this hand. Index 0 in the list is the button. */
export function seatRole(state: GameState, index: number): string | null {
  if (state.handNumber === 0) return null;
  const dealt: number[] = [];
  state.players.forEach((player, seat) => {
    if (player.holeCards.length > 0) dealt.push(seat);
  });
  if (!dealt.includes(index)) return null;

  const dealer = dealt.includes(state.dealerIndex) ? state.dealerIndex : dealt[0];
  const start = dealt.indexOf(dealer);
  const order = dealt.slice(start).concat(dealt.slice(0, start));
  const names = ROLES_BY_COUNT[order.length] ?? ['BTN', 'SB', 'BB'];
  return names[order.indexOf(index)] ?? null;
}
