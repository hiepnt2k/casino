'use client';

import { useEffect } from 'react';
import { stopSounds } from '@/lib/sound';
import type { Game } from '@/lib/wallet/api';
import { hearTable } from '@/stores/gameSounds';
import { useSoundStore } from '@/stores/soundStore';
import { focus } from './tableButtons';

/** Turns the sound on and off, and makes the table it stands at audible. */
export function SoundButton({ game }: { game: Game }) {
  const on = useSoundStore((s) => s.on);
  const toggle = useSoundStore((s) => s.toggle);

  useEffect(() => hearTable(game), [game]);

  return (
    <button
      type="button"
      aria-label="Sound"
      aria-pressed={on}
      title={on ? 'Turn sound off' : 'Turn sound on'}
      onClick={() => {
        if (on) stopSounds();
        toggle();
      }}
      className={`grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border border-[#e4c36a]/45 hover:border-[#e4c36a] hover:bg-[#e4c36a]/10 ${focus} ${on ? 'text-[#f0d78c]' : 'text-[#a89b86]'}`}
    >
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />
        {on ? <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" /> : <path d="m16 9.5 5 5M21 9.5l-5 5" />}
      </svg>
    </button>
  );
}
