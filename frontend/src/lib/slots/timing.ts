import { REELS } from './engine';

const FIRST_STOP_MS = 900;
const STAGGER_MS = 260;

/** When each reel stops, in milliseconds after the start. */
export const SPIN_STOPS: readonly number[] = Array.from({ length: REELS }, (_, reel) => FIRST_STOP_MS + reel * STAGGER_MS);
/** When the last one does. */
export const SPIN_MS = SPIN_STOPS[REELS - 1];
