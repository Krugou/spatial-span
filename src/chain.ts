/** Color chain: one sequence that keeps growing, three lives, and a streak multiplier. */
export const START_CHAIN = 2;
export const LIVES = 3;
const STREAK_STEP = 3;
const MAX_MULTIPLIER = 5;

export interface Chain {
  lives: number;
  score: number;
  /** Correct rounds in a row. */
  streak: number;
  longest: number;
  rounds: number;
}

export const newChain = (): Chain => ({ lives: LIVES, score: 0, streak: 0, longest: 0, rounds: 0 });

export const multiplier = (c: Chain) => Math.min(MAX_MULTIPLIER, 1 + Math.floor(c.streak / STREAK_STEP));

export function advanceChain(c: Chain, length: number, ok: boolean): Chain {
  const next = { ...c, rounds: c.rounds + 1 };
  if (ok) {
    next.score += length * 10 * multiplier(c);
    next.streak++;
    next.longest = Math.max(c.longest, length);
  } else {
    next.lives--;
    next.streak = 0;
  }
  return next;
}

/** Adds one block, never the same as the last one. */
export function extend(seq: readonly number[], blocks: number, rnd: () => number = Math.random): number[] {
  const last = seq.at(-1);
  if (last === undefined) return [Math.floor(rnd() * blocks)];
  const pick = Math.floor(rnd() * (blocks - 1));
  return [...seq, pick >= last ? pick + 1 : pick];
}

/** Playback speeds up as the chain grows, down to a readable floor. */
export const chainTiming = (length: number) => ({
  lit: Math.max(260, 540 - (length - START_CHAIN) * 26),
  gap: Math.max(140, 300 - (length - START_CHAIN) * 16),
});
