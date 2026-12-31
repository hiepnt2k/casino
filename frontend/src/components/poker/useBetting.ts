'use client';

import { useEffect, useState } from 'react';
import { formatChips } from '@/lib/poker/format';
import type { GameState } from '@/lib/poker/types';
import { getCallAmount, getMinRaiseTotal, humanCanCheck } from '@/lib/poker/gameEngine';

export interface BettingProps {
  state: GameState;
  onFold: () => void;
  onCheck: () => void;
  onCall: () => void;
  onRaise: (amount: number) => void;
}

export interface BetPreset {
  label: string;
  amount: number;
  hotkey?: string;
}

/** How long the first press of A stays armed. */
const ARMED_MS = 3000;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

/** The human's options, bet size and keyboard shortcuts, shared by both table layouts. */
export function useBetting({ state, onFold, onCheck, onCall, onRaise }: BettingProps) {
  const me = state.players.find((p) => p.isHuman)!;
  const showActions = state.waitingForHuman && !state.isHandOver;
  const callAmt = showActions ? getCallAmount(state) : 0;
  const canCheck = showActions && humanCanCheck(state);
  const sliderMax = me.chips;
  const sliderMin = showActions ? Math.min(getMinRaiseTotal(state), sliderMax) : 0;
  const canRaise = showActions && me.chips > callAmt;

  const [raiseAmt, setRaiseAmt] = useState(sliderMin);
  useEffect(() => {
    const target = callAmt + Math.max(state.pot, state.bigBlind) * 0.66;
    const potSized = Math.round(target / state.smallBlind) * state.smallBlind;
    setRaiseAmt(clamp(potSized, sliderMin, sliderMax));
  }, [state.handNumber, state.street, callAmt, sliderMin, sliderMax, state.pot, state.bigBlind, state.smallBlind]);
  const sized = clamp(raiseAmt, sliderMin, sliderMax);

  const step = state.bigBlind;
  const raiseTo = (multiple: number) => Math.max(state.currentBet, step) * multiple - me.betThisStreet;
  const double = clamp(raiseTo(2), sliderMin, sliderMax);
  const triple = clamp(raiseTo(3), sliderMin, sliderMax);
  const presets: BetPreset[] = [
    { label: 'Min', amount: sliderMin },
    { label: '2x', amount: double, hotkey: '2' },
    { label: '3x', amount: triple, hotkey: '3' },
    { label: '½ pot', amount: Math.round(callAmt + (state.pot + callAmt) * 0.5) },
    { label: 'Pot', amount: callAmt + state.pot + callAmt },
    { label: 'All-in', amount: sliderMax },
  ].map((preset) => ({ ...preset, amount: clamp(preset.amount, sliderMin, sliderMax) }));

  // All-in takes two presses of A. The first only arms it, for this decision and a few seconds.
  const decision = `${state.handNumber}-${state.street}-${state.history.length}`;
  const [armedFor, setArmedFor] = useState<string | null>(null);
  const armed = showActions && armedFor === decision;
  useEffect(() => {
    if (!armed) return;
    const t = window.setTimeout(() => setArmedFor(null), ARMED_MS);
    return () => window.clearTimeout(t);
  }, [armed]);

  useEffect(() => {
    if (!showActions) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const key = event.key.toUpperCase();
      if (key === 'A') {
        if (!armed) setArmedFor(decision);
        else if (canRaise) onRaise(sliderMax);
        else onCall();
        return;
      }
      setArmedFor(null);
      if (key === 'F') onFold();
      else if (key === 'C') (canCheck ? onCheck : onCall)();
      else if (key === 'R' && canRaise) onRaise(sized);
      else if (key === '2' && canRaise) onRaise(double);
      else if (key === '3' && canRaise) onRaise(triple);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showActions, armed, decision, canCheck, canRaise, sliderMax, sized, double, triple, onFold, onCheck, onCall, onRaise]);

  let cue = 'Waiting';
  if (canCheck) cue = 'Check';
  else if (showActions) cue = callAmt >= me.chips ? 'All-in' : `Call ${formatChips(callAmt)}`;

  const raiseTotal = me.betThisStreet + sized;
  const allInLabel = `Press A again: All-in ${formatChips(me.chips)}`;
  const callLabel = callAmt >= me.chips ? `All-in ${formatChips(callAmt)}` : `Call ${formatChips(callAmt)}`;
  const sizedLabel =
    sized >= me.chips
      ? `All-in ${formatChips(me.chips)}`
      : state.currentBet === 0
        ? `Bet ${formatChips(sized)}`
        : `Raise to ${formatChips(raiseTotal)}`;

  return {
    showActions,
    canCheck,
    canRaise,
    armed,
    /** Changes with every new decision, so a layout can reset what it had open. */
    decision,
    presets,
    sized,
    sliderMin,
    sliderMax,
    raiseTotal,
    cue,
    passiveLabel: canCheck ? 'Check' : armed && !canRaise ? allInLabel : callLabel,
    raiseLabel: armed ? allInLabel : sizedLabel,
    pickSize: setRaiseAmt,
    /** Snaps to whole big blinds, but lets both ends be reached exactly. */
    slideTo: (value: number) =>
      setRaiseAmt(value >= sliderMax ? sliderMax : clamp(Math.round(value / step) * step, sliderMin, sliderMax)),
    passive: canCheck ? onCheck : onCall,
    raise: () => onRaise(armed ? sliderMax : sized),
  };
}
