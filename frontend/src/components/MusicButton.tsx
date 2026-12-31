'use client';

import { useEffect, useRef, useState } from 'react';
import { useHydrated } from '@/hooks/useHydrated';
import { startMusic } from '@/lib/music';
import { openAudio } from '@/lib/sound';
import { useSoundStore } from '@/stores/soundStore';
import { focus } from './tableButtons';

/** Plays music on the page it is on, and turns it on and off. */
export function MusicButton() {
  const hydrated = useHydrated();
  const on = useSoundStore((s) => s.music);
  const toggle = useSoundStore((s) => s.toggleMusic);
  /** Off as long as the browser holds the music back, so the button never claims more than can be heard. */
  const [playing, setPlaying] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!hydrated || !on) return;
    const audio = openAudio();
    let stop: (() => void) | null = null;
    const update = () => {
      const audible = !document.hidden && audio.state === 'running';
      if (audible === (stop !== null)) return;
      if (stop) {
        stop();
        stop = null;
      } else {
        stop = startMusic(audio);
      }
      setPlaying(audible);
    };
    // Some browsers allow it right away. The others do from the first click or key, wherever that is.
    // The button has its own click, which would turn the music off again.
    const ask = (event: Event) => {
      if (!button.current?.contains(event.target as Node)) openAudio();
    };
    const gestures = ['pointerdown', 'pointerup', 'keydown'];
    update();
    audio.addEventListener('statechange', update);
    document.addEventListener('visibilitychange', update);
    gestures.forEach((gesture) => document.addEventListener(gesture, ask));
    return () => {
      audio.removeEventListener('statechange', update);
      document.removeEventListener('visibilitychange', update);
      gestures.forEach((gesture) => document.removeEventListener(gesture, ask));
      stop?.();
      setPlaying(false);
    };
  }, [hydrated, on]);

  return (
    <button
      ref={button}
      type="button"
      aria-label="Music"
      aria-pressed={playing}
      title={playing ? 'Turn music off' : 'Turn music on'}
      onClick={() => (on && !playing ? openAudio() : toggle())}
      className={`grid size-11 shrink-0 [@media(max-height:600px)]:size-9 cursor-pointer place-items-center rounded-full border border-[#e4c36a]/45 bg-[rgba(16,18,24,0.85)] transition hover:border-[#e4c36a] ${focus} ${playing ? 'text-[#f0d78c]' : 'text-[#a89b86]'}`}
    >
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M9 17.5V6l11-2v11.5" />
        <circle cx="6.5" cy="17.5" r="2.5" />
        <circle cx="17.5" cy="15.5" r="2.5" />
        {!playing && <path d="m3 3 18 18" />}
      </svg>
    </button>
  );
}
