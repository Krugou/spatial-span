export const START_LENGTH = 3;
export const MIN_LENGTH = 2;
export const MISSES_PER_DROP = 2;
export const DROPS_PER_SESSION = 3;

export interface Staircase {
  length: number;
  /** Consecutive misses at the current length. */
  misses: number;
  /** Lengths that were missed twice in a row. */
  drops: number[];
  maxSpan: number;
  correct: number;
  rounds: number;
}

export const newStaircase = (): Staircase => ({
  length: START_LENGTH,
  misses: 0,
  drops: [],
  maxSpan: 0,
  correct: 0,
  rounds: 0,
});

export function advance(s: Staircase, ok: boolean): Staircase {
  const next = { ...s, rounds: s.rounds + 1 };
  if (ok) {
    next.correct++;
    next.maxSpan = Math.max(s.maxSpan, s.length);
    next.length++;
    next.misses = 0;
  } else if (s.misses + 1 >= MISSES_PER_DROP) {
    next.drops = [...s.drops, s.length];
    next.length = Math.max(MIN_LENGTH, s.length - 1);
    next.misses = 0;
  } else {
    next.misses++;
  }
  return next;
}

/** The player chose to repeat a length after recalling it, instead of moving up. */
export const stayAt = (s: Staircase, length: number): Staircase => ({ ...s, length });

export const isFinished = (s: Staircase) => s.drops.length >= DROPS_PER_SESSION;

/** Mean of the lengths just below each double miss; null before the first one. */
export function threshold(s: Staircase): number | null {
  if (!s.drops.length) return null;
  return s.drops.reduce((sum, n) => sum + n - 1, 0) / s.drops.length;
}

export function shuffled<T>(items: readonly T[], rnd: () => number = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** No block repeats until all have been used, and never twice in a row. */
export function makeSequence(length: number, blocks: number, rnd: () => number = Math.random): number[] {
  const all = Array.from({ length: blocks }, (_, i) => i);
  const seq: number[] = [];
  while (seq.length < length) {
    const pass = shuffled(all, rnd);
    if (pass[0] === seq.at(-1)) pass.push(pass.shift()!);
    seq.push(...pass);
  }
  return seq.slice(0, length);
}
