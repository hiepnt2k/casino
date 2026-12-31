import { SPIN_STOPS } from './slots/timing';

/**
 * The sounds of the games. All of them are made here from tones and noise,
 * so there are no files to load and none to have the rights for.
 */

const VOLUME = 1.3;

let context: AudioContext | null = null;
/** Everything playing goes through here, so it can be cut off all at once. */
let out: GainNode | null = null;
let hiss: AudioBuffer | null = null;

/** Asks the browser for sound. It is only heard once the state is 'running', often not before a click or key. */
export function openAudio(): AudioContext {
  context ??= new AudioContext();
  if (context.state !== 'running') void context.resume().catch(() => undefined);
  return context;
}

/** Null means nothing can be heard now. What is played too early would come out all at once later. */
function listen(): AudioContext | null {
  return document.hidden || navigator.userActivation?.hasBeenActive === false ? null : openAudio();
}

/** Cuts off what is playing, for leaving a table or turning the sound off. */
export function stopSounds() {
  if (!context || !out) return;
  const old = out;
  old.gain.setTargetAtTime(0, context.currentTime, 0.02);
  window.setTimeout(() => old.disconnect(), 200);
  out = null;
}

interface Tone {
  /** Seconds from now. */
  at?: number;
  from: number;
  to?: number;
  long: number;
  loud: number;
  shape?: OscillatorType;
}

function tone(audio: AudioContext, { at = 0, from, to = from, long, loud, shape = 'sine' }: Tone) {
  const start = audio.currentTime + at;
  const source = audio.createOscillator();
  const level = audio.createGain();
  source.type = shape;
  source.frequency.setValueAtTime(from, start);
  source.frequency.exponentialRampToValueAtTime(to, start + long);
  level.gain.setValueAtTime(0.0001, start);
  level.gain.exponentialRampToValueAtTime(loud, start + 0.005);
  level.gain.exponentialRampToValueAtTime(0.0001, start + long);
  source.connect(level).connect(out!);
  source.start(start);
  source.stop(start + long + 0.02);
}

interface Noise {
  at?: number;
  /** Where in the sound the noise sits, in Hz. */
  from: number;
  to?: number;
  /** Higher is narrower. */
  sharp?: number;
  long: number;
  loud: number;
  /** Share of the time it takes to get loud. */
  rise?: number;
}

function noise(audio: AudioContext, { at = 0, from, to = from, sharp = 1, long, loud, rise = 0.05 }: Noise) {
  if (!hiss) {
    hiss = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const samples = hiss.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }
  const start = audio.currentTime + at;
  const source = audio.createBufferSource();
  source.buffer = hiss;
  source.loop = true;
  const filter = audio.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = sharp;
  filter.frequency.setValueAtTime(from, start);
  filter.frequency.exponentialRampToValueAtTime(to, start + long);
  const level = audio.createGain();
  level.gain.setValueAtTime(0.0001, start);
  level.gain.exponentialRampToValueAtTime(loud, start + long * rise);
  level.gain.exponentialRampToValueAtTime(0.0001, start + long);
  source.connect(filter).connect(level).connect(out!);
  source.start(start, Math.random() * 0.9);
  source.stop(start + long + 0.02);
}

/** Two clay chips touching. No two sound quite the same. */
function clink(audio: AudioContext, at = 0, loud = 1) {
  const pitch = 0.92 + Math.random() * 0.16;
  tone(audio, { at, from: 2900 * pitch, long: 0.05, loud: 0.16 * loud });
  tone(audio, { at: at + 0.035, from: 3700 * pitch, long: 0.06, loud: 0.12 * loud });
  noise(audio, { at, from: 4200, long: 0.03, loud: 0.25 * loud });
}

function swish(audio: AudioContext, at = 0) {
  noise(audio, { at, from: 2600, to: 1100, sharp: 0.8, long: 0.11, loud: 0.4, rise: 0.3 });
}

/** Notes one after the other, like a small bell. */
function chime(audio: AudioContext, notes: number[], gap: number, loud: number, at = 0) {
  notes.forEach((note, i) => {
    tone(audio, { at: at + i * gap, from: note, long: 0.45, loud, shape: 'triangle' });
    tone(audio, { at: at + i * gap, from: note * 2, long: 0.25, loud: loud * 0.35 });
  });
}

const SOUNDS = {
  chip: (audio: AudioContext) => clink(audio),
  chipBack: (audio: AudioContext) => clink(audio, 0, 0.5),
  /** A stack pushed in. */
  chips: (audio: AudioContext) => [0, 0.07, 0.13, 0.21].forEach((at) => clink(audio, at, 0.85)),
  coins: (audio: AudioContext) => [0, 0.06, 0.13, 0.19, 0.27, 0.36, 0.44].forEach((at, i) => clink(audio, at, 1 - i * 0.08)),
  card: (audio: AudioContext) => swish(audio),
  flip: (audio: AudioContext) => {
    swish(audio);
    noise(audio, { at: 0.08, from: 1500, long: 0.04, loud: 0.5 });
  },
  fold: (audio: AudioContext) => noise(audio, { from: 1200, to: 500, sharp: 0.8, long: 0.16, loud: 0.3, rise: 0.3 }),
  /** Knuckles on the table. */
  check: (audio: AudioContext) => [0, 0.13].forEach((at) => tone(audio, { at, from: 210, to: 90, long: 0.08, loud: 0.5 })),
  turn: (audio: AudioContext) => chime(audio, [659, 880], 0.1, 0.13),
  dice: (audio: AudioContext) => {
    // Shaken, then thrown: the knocks come slower and softer as the dice settle.
    [0.05, 0.12, 0.2, 0.42, 0.5, 0.62, 0.7, 0.86, 0.98, 1.16, 1.36].forEach((at, i) => {
      const loud = i < 3 ? 0.35 : 0.75 - i * 0.05;
      noise(audio, { at, from: 1500 + Math.random() * 1100, sharp: 3, long: 0.045, loud });
      tone(audio, { at, from: 420 + Math.random() * 160, to: 240, long: 0.05, loud: loud * 0.35 });
    });
  },
  /** The ball runs round the rim, then hops over the pockets. The wheel turns for six seconds. */
  wheel: (audio: AudioContext) => {
    noise(audio, { from: 1900, to: 700, sharp: 2.5, long: 5, loud: 0.3, rise: 0.08 });
    for (let at = 0.2, gap = 0.11; at < 4.6; at += gap, gap *= 1.055) {
      noise(audio, { at, from: 2600, sharp: 4, long: 0.02, loud: 0.12 });
    }
    [4.5, 4.68, 4.82, 5.05, 5.18, 5.27, 5.33].forEach((at, i) => {
      tone(audio, { at, from: 1500 - i * 60, to: 900, long: 0.05, loud: 0.24 - i * 0.02 });
      noise(audio, { at, from: 3200, sharp: 3, long: 0.03, loud: 0.4 - i * 0.04 });
    });
  },
  reels: (audio: AudioContext) => {
    const last = SPIN_STOPS[SPIN_STOPS.length - 1] / 1000;
    noise(audio, { from: 500, to: 900, sharp: 0.7, long: last, loud: 0.12, rise: 0.1 });
    for (let at = 0; at < last; at += 0.07) tone(audio, { at, from: 760, long: 0.025, loud: 0.035, shape: 'square' });
    for (const stop of SPIN_STOPS) {
      tone(audio, { at: stop / 1000, from: 190, to: 70, long: 0.11, loud: 0.6 });
      noise(audio, { at: stop / 1000, from: 2200, long: 0.03, loud: 0.35 });
    }
  },
  ball: (audio: AudioContext) => tone(audio, { from: 480 + Math.random() * 80, to: 860, long: 0.09, loud: 0.22 }),
  win: (audio: AudioContext) => chime(audio, [523, 659, 784, 1047], 0.09, 0.2),
  bigWin: (audio: AudioContext) => {
    chime(audio, [523, 659, 784, 1047, 784, 1047, 1319, 1568], 0.11, 0.22);
    chime(audio, [1047, 1319, 1568, 2093], 0.0, 0.08, 0.95);
    for (let i = 0; i < 12; i++) clink(audio, 0.3 + i * 0.09, 0.4);
  },
  lose: (audio: AudioContext) => {
    tone(audio, { from: 330, to: 311, long: 0.2, loud: 0.12, shape: 'triangle' });
    tone(audio, { at: 0.17, from: 247, to: 220, long: 0.35, loud: 0.12, shape: 'triangle' });
  },
  push: (audio: AudioContext) => tone(audio, { from: 440, long: 0.25, loud: 0.12, shape: 'triangle' }),
};

export type Sound = keyof typeof SOUNDS;

export function playSound(sound: Sound) {
  const audio = listen();
  if (!audio) return;
  if (!out) {
    out = audio.createGain();
    out.gain.value = VOLUME;
    out.connect(audio.destination);
  }
  SOUNDS[sound](audio);
}
