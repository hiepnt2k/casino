/**
 * Quiet lounge jazz for the lobby: electric piano, bass, brushes and now and then a few notes
 * on a vibraphone. It is played live from the chords below, so it never repeats exactly.
 */

const VOLUME = 1.5;
/** Seconds. */
const BEAT = 60 / 88;
const BAR = BEAT * 4;
/** The second half of a beat comes late, which is what makes it swing. */
const SWING = BEAT * 0.64;

/** Notes are numbers as on a MIDI keyboard, where 60 is the middle C. */
interface Chord {
  /** Root, third and fifth. */
  bass: [number, number, number];
  keys: number[];
  /** What fits on top. */
  tune: number[];
}

const Dm9: Chord = { bass: [38, 41, 45], keys: [53, 57, 60, 64], tune: [69, 72, 74, 76, 77] };
const G13: Chord = { bass: [43, 47, 38], keys: [53, 57, 59, 64], tune: [69, 71, 74, 76, 77] };
const Cmaj9: Chord = { bass: [36, 40, 43], keys: [52, 55, 59, 62], tune: [67, 71, 72, 74, 76] };
const A7: Chord = { bass: [45, 37, 40], keys: [55, 58, 61, 65], tune: [69, 70, 73, 76, 77] };
const Fmaj9: Chord = { bass: [41, 45, 36], keys: [52, 55, 57, 60], tune: [67, 69, 72, 76, 79] };
const Bb13: Chord = { bass: [46, 38, 41], keys: [56, 60, 62, 67], tune: [67, 70, 72, 74, 79] };
const Em7: Chord = { bass: [40, 43, 47], keys: [55, 59, 62, 66], tune: [67, 71, 74, 76, 78] };

const SONG = [Dm9, G13, Cmaj9, A7, Dm9, G13, Cmaj9, Cmaj9, Fmaj9, Bb13, Em7, A7, Dm9, G13, Cmaj9, A7];
/** When the piano comes in, in beats. One of these for each bar. */
const COMPING = [[0, 2.64], [0], [0.64, 3], [1, 2.64], [0, 1.64]];

const pitch = (note: number) => 440 * 2 ** ((note - 69) / 12);
const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/** A room for the band: noise that dies away. */
function room(audio: BaseAudioContext): ConvolverNode {
  const length = Math.round(audio.sampleRate * 1.8);
  const buffer = audio.createBuffer(2, length, audio.sampleRate);
  for (let side = 0; side < 2; side++) {
    const samples = buffer.getChannelData(side);
    for (let i = 0; i < length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
  }
  const echo = audio.createConvolver();
  echo.buffer = buffer;
  return echo;
}

/** The instruments, all playing into `to`. */
function band(audio: BaseAudioContext, to: AudioNode) {
  const dry = audio.createBiquadFilter();
  dry.type = 'lowpass';
  dry.frequency.value = 5200;
  const wet = audio.createGain();
  wet.gain.value = 0.22;
  dry.connect(to);
  dry.connect(wet).connect(room(audio)).connect(to);

  const hiss = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
  const samples = hiss.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  const note = (at: number, frequency: number, long: number, loud: number, shape: OscillatorType = 'sine') => {
    const source = audio.createOscillator();
    const level = audio.createGain();
    source.type = shape;
    source.frequency.value = frequency;
    level.gain.setValueAtTime(0.0001, at);
    level.gain.exponentialRampToValueAtTime(loud, at + 0.012);
    level.gain.exponentialRampToValueAtTime(0.0001, at + long);
    source.connect(level).connect(dry);
    source.start(at);
    source.stop(at + long + 0.02);
  };

  return {
    piano(at: number, keys: number[], loud: number) {
      keys.forEach((key, i) => {
        // Fingers never land all at once.
        const start = at + i * 0.008;
        note(start, pitch(key), 2.2, loud);
        note(start, pitch(key) * 2.003, 0.9, loud * 0.25);
      });
    },
    bass(at: number, key: number) {
      note(at, pitch(key), BEAT * 1.05, 0.3, 'triangle');
    },
    vibes(at: number, key: number, loud: number) {
      note(at, pitch(key), 1.8, loud);
      note(at, pitch(key) * 4, 0.35, loud * 0.2);
    },
    brush(at: number, long: number, loud: number) {
      const source = audio.createBufferSource();
      source.buffer = hiss;
      const filter = audio.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 3800;
      const level = audio.createGain();
      level.gain.setValueAtTime(0.0001, at);
      level.gain.exponentialRampToValueAtTime(loud, at + long * 0.25);
      level.gain.exponentialRampToValueAtTime(0.0001, at + long);
      source.connect(filter).connect(level).connect(dry);
      source.start(at, Math.random() * 0.5);
      source.stop(at + long + 0.02);
    },
  };
}

/** Writes one bar down for the band, starting at `at`. */
function playBar({ piano, bass, vibes, brush }: ReturnType<typeof band>, bar: number, at: number) {
  const chord = SONG[bar % SONG.length];
  const next = SONG[(bar + 1) % SONG.length];

  const [root, third, fifth] = chord.bass;
  // The last note leads into the next chord from just above or below.
  const lead = next.bass[0] + (Math.random() < 0.5 ? 1 : -1);
  [root, third, fifth, lead].forEach((key, beat) => bass(at + beat * BEAT, key));

  for (const beat of pick(COMPING)) piano(at + beat * BEAT, chord.keys, 0.05 + Math.random() * 0.015);

  for (let beat = 0; beat < 4; beat++) {
    brush(at + beat * BEAT, 0.16, beat % 2 ? 0.05 : 0.022);
    if (beat % 2) brush(at + beat * BEAT + SWING, 0.07, 0.018);
  }

  // Two bars of tune, two bars of rest.
  if (bar % 4 < 2) {
    let key = Math.floor(Math.random() * chord.tune.length);
    for (let half = 0; half < 8; half++) {
      if (Math.random() < 0.55) continue;
      key = Math.min(chord.tune.length - 1, Math.max(0, key + pick([-1, -1, 1, 1, 2, -2])));
      vibes(at + Math.floor(half / 2) * BEAT + (half % 2 ? SWING : 0), chord.tune[key], 0.05 + Math.random() * 0.03);
    }
  }
}

/** Starts the music. Call the result to stop it. */
export function startMusic(audio: AudioContext): () => void {
  const out = audio.createGain();
  out.gain.setValueAtTime(0.0001, audio.currentTime);
  out.gain.exponentialRampToValueAtTime(VOLUME, audio.currentTime + 2.5);
  out.connect(audio.destination);

  const players = band(audio, out);
  let bar = 0;
  let next = audio.currentTime + 0.15;
  const keepUp = () => {
    // After a pause, such as a sleeping laptop, it goes on from here.
    if (next < audio.currentTime) next = audio.currentTime + 0.1;
    // Timers in hidden pages only run once a second, so there is always more than that written down.
    while (next < audio.currentTime + 2.5) {
      playBar(players, bar++, next);
      next += BAR;
    }
  };
  keepUp();
  const timer = window.setInterval(keepUp, 500);

  return () => {
    window.clearInterval(timer);
    out.gain.cancelScheduledValues(audio.currentTime);
    out.gain.setTargetAtTime(0, audio.currentTime, 0.12);
    window.setTimeout(() => out.disconnect(), 900);
  };
}
