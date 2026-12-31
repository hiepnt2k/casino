import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface SoundStore {
  /** The noises of the games. */
  on: boolean;
  /** The music of the lobby. */
  music: boolean;
  toggle: () => void;
  toggleMusic: () => void;
}

/** What the player wants to hear. */
export const useSoundStore = create<SoundStore>()(
  persist(
    (set) => ({
      on: true,
      music: true,
      toggle: () => set((s) => ({ on: !s.on })),
      toggleMusic: () => set((s) => ({ music: !s.music })),
    }),
    {
      name: 'casino-sound',
      storage: createJSONStorage(() => window.sessionStorage),
      partialize: ({ on, music }) => ({ on, music }),
    },
  ),
);
