/** Daily challenge: the same board and sequences for everyone on a given date, one try, three misses. */
import { makeSequence, START_LENGTH } from './staircase.ts';

export const DAILY_MISSES = 3;

export interface Daily {
  /** Local date, YYYY-MM-DD. */
  day: string;
  /** One entry per round, true when recalled correctly. */
  results: boolean[];
}

export interface DailyStats {
  /** Last day that was finished, and how many in a row ended there. */
  last: string;
  streak: number;
  best: number;
  played: number;
}

export const dayKey = (d: Date) =>
  [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');

export function dayDate(day: string, offset = 0): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y!, m! - 1, d! + offset);
}

export const newDaily = (day: string): Daily => ({ day, results: [] });

const correct = (d: Daily) => d.results.filter(Boolean).length;
export const dailyMisses = (d: Daily) => d.results.length - correct(d);
export const dailyLength = (d: Daily) => START_LENGTH + correct(d);
export const dailySpan = (d: Daily) => (correct(d) ? dailyLength(d) - 1 : 0);
export const dailyFinished = (d: Daily) => dailyMisses(d) >= DAILY_MISSES;

/** Random numbers that depend only on the text (FNV-1a hash into mulberry32). */
export function seeded(text: string): () => number {
  let state = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) state = Math.imul(state ^ text.charCodeAt(i), 0x01000193);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let x = Math.imul(state ^ (state >>> 15), state | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export const boardRandom = (day: string) => seeded(`${day}:board`);

/** Seeded by length and attempt, so everyone meets the same sequence at the same point. */
export function dailySequence(d: Daily, blocks: number): number[] {
  const attempt = d.results.length - 1 - d.results.lastIndexOf(true);
  const length = dailyLength(d);
  return makeSequence(length, blocks, seeded(`${d.day}:${length}:${attempt}`));
}

/** Zero once a whole day has been skipped. */
export const currentStreak = (s: DailyStats, today: string) =>
  s.last === today || s.last === dayKey(dayDate(today, -1)) ? s.streak : 0;

export function recordDaily(s: DailyStats, d: Daily): DailyStats {
  if (d.day <= s.last) return s;
  return {
    last: d.day,
    streak: currentStreak(s, d.day) + 1,
    best: Math.max(s.best, dailySpan(d)),
    played: s.played + 1,
  };
}
