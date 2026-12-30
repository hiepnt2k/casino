'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { formatChips } from '@/lib/poker/format';
import type { GameState } from '@/lib/poker/types';
import { getCallAmount, getMinRaiseTotal, humanCanCheck } from '@/lib/poker/gameEngine';

interface Props {
  state: GameState;
  /** Between hands, or once out, the table shows its own button. */
  hidden: boolean;
  onFold: () => void;
  onCheck: () => void;
  onCall: () => void;
  onRaise: (amount: number) => void;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

/** How long the first press of A stays armed. */
const ARMED_MS = 3000;

const GOLD = 'bg-[linear-gradient(180deg,#f0d78c,#c9a227)] text-[#1a1408]';
const BLUE = 'bg-[linear-gradient(180deg,#3c516e,#24344c)] text-[#f4f7fb]';
const RED = 'bg-[linear-gradient(180deg,#9a3d3d,#6e2424)] text-white';
const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f0d78c]';
const button = `min-h-11 cursor-pointer rounded-xl px-2.5 text-[0.9rem] font-extrabold whitespace-nowrap tabular-nums transition hover:brightness-110 active:translate-y-px ${focus}`;

export function ActionPanel({ state, hidden, onFold, onCheck, onCall, onRaise }: Props) {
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
  const presets: { label: string; amount: number; hotkey?: string }[] = [
    { label: 'Min', amount: sliderMin },
    { label: '2x', amount: double, hotkey: '2' },
    { label: '3x', amount: triple, hotkey: '3' },
    { label: '½ pot', amount: Math.round(callAmt + (state.pot + callAmt) * 0.5) },
    { label: 'Pot', amount: callAmt + state.pot + callAmt },
    { label: 'All-in', amount: sliderMax },
  ];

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

  // Opens on mouse hover or keyboard focus. Touch has no hover, so a tap keeps it open.
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);
  const open = hover || pinned || armed;
  const closeTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(closeTimer.current), []);
  const show = () => {
    window.clearTimeout(closeTimer.current);
    setHover(true);
  };
  const hideSoon = () => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setHover(false), 220);
  };
  const onlyMouse = (run: () => void) => (event: PointerEvent) => {
    if (event.pointerType === 'mouse') run();
  };

  let cue = 'Waiting';
  if (canCheck) cue = 'Check';
  else if (showActions) cue = callAmt >= me.chips ? 'All-in' : `Call ${formatChips(callAmt)}`;

  const raiseTotal = me.betThisStreet + sized;
  const allInLabel = `Press A again: All-in ${formatChips(me.chips)}`;
  const callLabel = callAmt >= me.chips ? `All-in ${formatChips(callAmt)}` : `Call ${formatChips(callAmt)}`;
  const raiseLabel =
    sized >= me.chips
      ? `All-in ${formatChips(me.chips)}`
      : state.currentBet === 0
        ? `Bet ${formatChips(sized)}`
        : `Raise to ${formatChips(raiseTotal)}`;

  return (
    <section
      aria-label="Your actions"
      // Keep the space so nothing jumps.
      className={`poker-dock z-10 ${hidden ? 'invisible' : ''}`}
    >
      <div
        className={`poker-tray flex flex-col items-end gap-2 ${open ? '' : 'pointer-events-none'}`}
        onPointerEnter={onlyMouse(show)}
        onPointerLeave={onlyMouse(hideSoon)}
        onFocus={(event) => {
          if (event.target.matches(':focus-visible')) show();
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) hideSoon();
        }}
      >
        <div
          id="poker-controls"
          inert={!open}
          className={`poker-controls flex flex-col items-center justify-center gap-2 rounded-2xl border border-[#e4c36a]/45 bg-[#12151b] p-2.5 shadow-[0_18px_40px_rgba(0,0,0,0.5)] transition duration-200 ${open ? '' : 'translate-y-3 opacity-0'}`}
        >
          {!showActions && (
            <p className="m-0 px-3 py-2.5 text-sm font-semibold text-[#a89b86]">Waiting for the table</p>
          )}

          {canRaise && sliderMax > sliderMin && (
            <div className="flex w-full flex-col items-center gap-1.5">
              <div className="flex flex-wrap justify-center gap-1">
                {presets.map((preset) => {
                  const amount = clamp(preset.amount, sliderMin, sliderMax);
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      aria-pressed={amount === sized}
                      title={preset.hotkey && `Press ${preset.hotkey} to raise ${preset.label} right away`}
                      className={`min-h-8 cursor-pointer rounded-full border px-2 text-[0.78rem] font-bold whitespace-nowrap ${focus} ${amount === sized ? 'border-[#e4c36a] bg-[#e4c36a]/20 text-[#f0d78c]' : 'border-[#e4c36a]/30 text-[#e7dcc8] hover:border-[#e4c36a]'}`}
                      onClick={() => setRaiseAmt(amount)}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
              <input
                aria-label="Bet size"
                aria-valuetext={formatChips(raiseTotal)}
                className="h-6 w-full max-w-[300px] min-w-0 cursor-pointer accent-[#e4c36a]"
                type="range"
                min={sliderMin}
                max={sliderMax}
                step={1}
                value={sized}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  // Snap to whole big blinds, but let both ends be reached exactly.
                  const snapped = Math.round(value / step) * step;
                  setRaiseAmt(value >= sliderMax ? sliderMax : clamp(snapped, sliderMin, sliderMax));
                }}
              />
            </div>
          )}

          {showActions && (
            <div className="poker-buttons flex w-full max-w-[560px] gap-2">
              <button type="button" aria-keyshortcuts="F" title="F" className={`${button} ${RED} flex-1`} onClick={onFold}>
                Fold
              </button>
              <button type="button" aria-keyshortcuts="C" title="C" className={`${button} ${BLUE} flex-1`} onClick={canCheck ? onCheck : onCall}>
                {canCheck ? 'Check' : armed && !canRaise ? allInLabel : callLabel}
              </button>
              {canRaise && (
                <button type="button" aria-keyshortcuts="R" title="R" className={`${button} ${GOLD} flex-[1.4]`} onClick={() => onRaise(armed ? sliderMax : sized)}>
                  {armed ? allInLabel : raiseLabel}
                </button>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          aria-expanded={open}
          aria-controls="poker-controls"
          aria-label={`${showActions ? 'Your turn' : 'Actions'}: ${cue}`}
          title={cue}
          onClick={() => setPinned((value) => !value)}
          className={`poker-handle pointer-events-auto grid size-14 shrink-0 cursor-pointer place-items-center rounded-full ${focus} ${pinned ? 'ring-2 ring-[#e4c36a] ring-offset-2 ring-offset-[#0a0b0f]' : ''} ${showActions && !open ? 'animate-turn' : ''}`}
          style={{ background: 'repeating-conic-gradient(from -11deg, #f4efe3 0 22deg, #b3262e 0 60deg)' }}
        >
          <span aria-hidden className="size-9 rounded-full border border-dashed border-white/60 bg-[#b3262e]" />
        </button>
      </div>
    </section>
  );
}
