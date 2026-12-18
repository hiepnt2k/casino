'use client';

import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { formatMoney } from '@/lib/poker/format';
import type { GameState } from '@/lib/poker/types';
import { getCallAmount, getMinRaiseTotal, humanCanCheck } from '@/lib/poker/gameEngine';

const COLLAPSED_WIDTH = 200;
const EXPANDED_WIDTH = 352;
const PANEL_SPRING = { type: 'spring' as const, visualDuration: 0.32, bounce: 0 };

interface Props {
  state: GameState;
  onFold: () => void;
  onCheck: () => void;
  onCall: () => void;
  onRaise: (amount: number) => void;
  onDeal: () => void;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

const button =
  'min-w-[92px] cursor-pointer rounded-xl px-3 py-1.5 text-[0.82rem] font-extrabold transition hover:brightness-105 active:translate-y-px active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40';

export function ActionPanel({ state, onFold, onCheck, onCall, onRaise, onDeal }: Props) {
  const me = state.players.find((p) => p.isHuman)!;
  const heroToCall = Math.min(Math.max(0, state.currentBet - me.betThisStreet), me.chips);
  const callAmt = state.waitingForHuman ? getCallAmount(state) : heroToCall;
  const minRaiseAdd = getMinRaiseTotal(state);
  const canCheck = humanCanCheck(state);
  const maxRaise = me.chips;
  const sliderMin = Math.min(minRaiseAdd, maxRaise);
  const sliderMax = maxRaise;
  const showActions = state.waitingForHuman && !state.isHandOver;
  const aliveWithChips = state.players.filter((p) => p.chips > 0).length;
  const canRaise = me.chips > callAmt && sliderMax >= sliderMin;

  const [raiseAmt, setRaiseAmt] = useState(sliderMin);
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);
  const open = hover || pinned;
  const reduceMotion = useReducedMotion();
  const closeTimer = useRef<number | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const [sheetHeight, setSheetHeight] = useState(240);
  const [closedHeight, setClosedHeight] = useState(78);
  const panelTransition = reduceMotion ? { duration: 0 } : PANEL_SPRING;

  useLayoutEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    const measure = () => {
      const header = sheet.querySelector<HTMLElement>('[data-dock-header]');
      const nextSheet = sheet.offsetHeight;
      const nextClosed = header?.offsetHeight ?? nextSheet;
      setSheetHeight((height) => (height === nextSheet ? height : nextSheet));
      setClosedHeight((height) => (height === nextClosed ? height : nextClosed));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(sheet);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
    };
  }, []);

  const armOpen = () => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    setHover(true);
  };

  const armClose = () => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setHover(false), 180);
  };

  useEffect(() => {
    const potSized = Math.round(callAmt + Math.max(state.pot, state.bigBlind) * 0.66);
    setRaiseAmt(clamp(potSized, sliderMin, sliderMax));
  }, [state.handNumber, state.street, callAmt, sliderMin, sliderMax, state.pot, state.bigBlind]);

  const sized = clamp(raiseAmt, sliderMin, sliderMax);
  const step = state.bigBlind;
  const wager = Math.max(state.currentBet, step);
  const raiseTo = (multiple: number) => {
    const extra = wager * multiple - me.betThisStreet;
    const snapped = Math.round(extra / step) * step;
    return clamp(snapped, sliderMin, sliderMax);
  };
  const presets = [
    { label: '2Bet', amount: raiseTo(2) },
    { label: '3Bet', amount: raiseTo(3) },
    { label: 'Min', amount: sliderMin },
    { label: '½ pot', amount: Math.round(callAmt + state.pot * 0.5) },
    { label: 'Pot', amount: Math.round(callAmt + state.pot) },
    { label: 'All-in', amount: maxRaise },
  ];

  const cue = state.isHandOver
    ? state.handNumber === 0
      ? 'Deal'
      : 'Next hand'
    : showActions
      ? canCheck
        ? 'Check'
        : callAmt >= me.chips
          ? 'All-in'
          : `Call ${formatMoney(callAmt)}`
      : 'Waiting';

  return (
    <aside
      className="absolute right-3 bottom-3 z-30 max-w-[calc(100%-1.5rem)]"
      onMouseEnter={armOpen}
      onMouseLeave={armClose}
      onFocusCapture={armOpen}
      onBlurCapture={(event) => {
        const next = event.relatedTarget;
        if (!(next instanceof Node) || !event.currentTarget.contains(next)) armClose();
      }}
    >
      <motion.div
        className={[
          'relative box-content overflow-hidden rounded-[20px] border bg-[linear-gradient(180deg,rgba(22,25,32,0.98),rgba(10,12,16,0.98))] shadow-[0_18px_40px_rgba(0,0,0,0.45)]',
          open ? 'border-[#e4c36a]/55' : 'border-[#e4c36a]/30',
        ].join(' ')}
        initial={false}
        animate={{
          width: open ? EXPANDED_WIDTH : COLLAPSED_WIDTH,
          height: open ? sheetHeight : closedHeight,
        }}
        transition={panelTransition}
      >
        <div ref={sheetRef} className="absolute top-0 right-0 w-[352px] max-w-[calc(100vw-1.5rem)]">
        <div data-dock-header className="flex justify-end">
        <button
          type="button"
          className="flex cursor-pointer items-center gap-2.5 px-2.5 py-2 text-left"
          aria-expanded={open}
          onClick={() => setPinned((value) => !value)}
        >
          <span
            className={[
              'grid size-10 shrink-0 place-items-center rounded-full border-2 border-[#f4e7bf] text-[0.62rem] font-black tracking-[0.08em] text-[#1a1408]',
              'bg-[radial-gradient(circle_at_50%_50%,transparent_0_5px,#1a1408_5.5px_7px,transparent_7.5px),repeating-conic-gradient(#f7f4ee_0_18deg,#c9a227_0_36deg)]',
              'shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_4px_10px_rgba(0,0,0,0.35)]',
              showActions && !open ? 'animate-turn' : '',
            ].join(' ')}
          >
            BET
          </span>
          <span className="min-w-0">
            <span className="block text-[0.58rem] font-bold tracking-[0.12em] text-[#a89b86] uppercase">
              {showActions ? 'Your turn' : state.isHandOver ? 'Hand' : 'Table'}
            </span>
            <span className="block truncate text-[0.95rem] leading-tight font-extrabold text-[#f0d78c] tabular-nums">
              {cue}
            </span>
            <span
              className={`block h-3 text-[0.58rem] leading-3 text-[#8d8272] transition-opacity duration-200 ${open ? 'opacity-0' : 'opacity-100'}`}
            >
              Hover to open
            </span>
          </span>
          <motion.span
            aria-hidden
            className="mr-0.5 inline-block text-sm text-[#e4c36a]"
            initial={false}
            animate={{ rotate: open ? 180 : 0 }}
            transition={panelTransition}
          >
            ⌃
          </motion.span>
        </button>
        </div>

        <div className={open ? '' : 'pointer-events-none'} aria-hidden={open ? undefined : true}>
          <div className="flex flex-col gap-2 border-t border-white/10 px-3 pt-2 pb-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                ['Stack', formatMoney(me.chips)],
                ['Call', state.isHandOver ? '—' : formatMoney(heroToCall)],
                ['Pot', formatMoney(state.pot)],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex items-baseline gap-1.5 rounded-full border border-white/5 bg-white/5 px-2 py-0.5"
                >
                  <span className="text-[0.62rem] tracking-[0.08em] text-[#a89b86] uppercase">{label}</span>
                  <strong className="text-[0.82rem] text-[#f7f2e8] tabular-nums">{value}</strong>
                </div>
              ))}
            </div>
            <p className="m-0 text-[0.78rem] leading-snug text-[#e7dcc8]">{state.lastAction}</p>

            {state.isHandOver ? (
              aliveWithChips >= 2 ? (
                <button
                  className={`${button} bg-[linear-gradient(180deg,#f0d78c,#c9a227)] text-[#1a1408] shadow-[0_6px_16px_rgba(201,162,39,0.25)]`}
                  onClick={onDeal}
                >
                  {state.handNumber === 0 ? 'Deal cards' : 'Next hand'}
                </button>
              ) : (
                <p className="m-0 text-[0.82rem] text-[#e7dcc8]">
                  {me.chips > 0 ? 'You cleaned the table.' : 'You are out. Refresh to play again.'}
                </p>
              )
            ) : showActions ? (
              <>
                <div className="flex flex-wrap gap-2">
                  <button className={`${button} bg-[linear-gradient(180deg,#9a3d3d,#6e2424)] text-white`} onClick={onFold}>
                    Fold
                  </button>
                  {canCheck ? (
                    <button
                      className={`${button} bg-[linear-gradient(180deg,#3c516e,#24344c)] text-[#f4f7fb]`}
                      onClick={onCheck}
                    >
                      Check
                    </button>
                  ) : (
                    <button
                      className={`${button} bg-[linear-gradient(180deg,#3c516e,#24344c)] text-[#f4f7fb]`}
                      onClick={onCall}
                    >
                      {callAmt >= me.chips ? `All-in ${formatMoney(me.chips)}` : `Call ${formatMoney(callAmt)}`}
                    </button>
                  )}
                  {canRaise && (
                    <button
                      className={`${button} bg-[linear-gradient(180deg,#f0d78c,#c9a227)] text-[#1a1408] shadow-[0_6px_16px_rgba(201,162,39,0.25)]`}
                      onClick={() => onRaise(sized)}
                    >
                      {state.currentBet === 0 ? 'Bet' : 'Raise'} {formatMoney(sized)}
                    </button>
                  )}
                </div>

                {canRaise && sliderMax > sliderMin && (
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {presets.map((preset) => {
                        const amount = clamp(preset.amount, sliderMin, sliderMax);
                        const active = amount === sized;
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            title={`To ${formatMoney(me.betThisStreet + amount)}`}
                            className={`cursor-pointer rounded-full border px-2.5 py-1 text-[0.75rem] font-bold ${active ? 'border-[#e4c36a] bg-[#e4c36a]/15 text-[#f0d78c]' : 'border-[#e4c36a]/30 bg-transparent text-[#e7dcc8] hover:border-[#e4c36a] hover:text-[#f0d78c]'}`}
                            onClick={() => setRaiseAmt(amount)}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                    <label className="flex items-center gap-3 font-extrabold text-[#e4c36a] tabular-nums">
                      <input
                        className="h-1 flex-1 accent-[#e4c36a]"
                        type="range"
                        min={sliderMin}
                        max={sliderMax}
                        step={state.bigBlind}
                        value={sized}
                        onChange={(e) => setRaiseAmt(Number(e.target.value))}
                      />
                      <span>{formatMoney(sized)}</span>
                    </label>
                  </div>
                )}
              </>
            ) : (
              <div className="flex items-center gap-2.5 text-[0.78rem] font-semibold tracking-[0.04em] text-[#a89b86] uppercase">
                <span className="inline-flex gap-1" aria-hidden>
                  <i className="size-1.5 animate-dot rounded-full bg-[#e4c36a]" />
                  <i className="size-1.5 animate-dot rounded-full bg-[#e4c36a] [animation-delay:0.15s]" />
                  <i className="size-1.5 animate-dot rounded-full bg-[#e4c36a] [animation-delay:0.3s]" />
                </span>
                Waiting for the table
              </div>
            )}
          </div>
        </div>
        </div>
      </motion.div>
    </aside>
  );
}
