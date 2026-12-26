import { DEFAULT_VOLUME } from './audio.ts';
import type { Daily, DailyStats } from './daily.ts';

export type Direction = 'forward' | 'reverse';
export type Mode = 'classic' | 'color' | 'daily';
export type Speed = 'slow' | 'normal' | 'fast';
export type Lang = 'en' | 'fi';

export interface Session {
  at: number;
  direction: Direction;
  maxSpan: number;
  threshold: number | null;
  correct: number;
  rounds: number;
}

export interface Saved {
  lang: Lang | null;
  sound: boolean;
  music: boolean;
  /** 0 to 1. */
  soundVolume: number;
  musicVolume: number;
  speed: Speed;
  mode: Mode;
  keys: boolean;
  direction: Direction;
  practice: boolean;
  shift: boolean;
  best: Record<Direction, number>;
  bestScore: number;
  bestChain: number;
  /** The latest daily challenge, finished or not. */
  daily: Daily;
  dailyStats: DailyStats;
  correct: number;
  rounds: number;
  history: Session[];
}

const KEY = 'spatial-span:v1';
const HISTORY_LIMIT = 50;

const defaults = (): Saved => ({
  lang: null,
  sound: true,
  music: true,
  soundVolume: DEFAULT_VOLUME,
  musicVolume: DEFAULT_VOLUME,
  speed: 'normal',
  mode: 'classic',
  keys: false,
  direction: 'forward',
  practice: false,
  shift: true,
  best: { forward: 0, reverse: 0 },
  bestScore: 0,
  bestChain: 0,
  daily: { day: '', results: [] },
  dailyStats: { last: '', streak: 0, best: 0, played: 0 },
  correct: 0,
  rounds: 0,
  history: [],
});

const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
const volume = (v: unknown) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : DEFAULT_VOLUME);
const day = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) ? v : '');

export function load(): Saved {
  const d = defaults();
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Saved> | null;
    if (!raw || typeof raw !== 'object') return d;
    return {
      lang: raw.lang === 'en' || raw.lang === 'fi' ? raw.lang : null,
      sound: raw.sound !== false,
      music: raw.music !== false,
      soundVolume: volume(raw.soundVolume),
      musicVolume: volume(raw.musicVolume),
      speed: raw.speed === 'slow' || raw.speed === 'fast' ? raw.speed : 'normal',
      mode: raw.mode === 'color' || raw.mode === 'daily' ? raw.mode : 'classic',
      keys: raw.keys === true,
      direction: raw.direction === 'reverse' ? 'reverse' : 'forward',
      practice: raw.practice === true,
      shift: raw.shift !== false,
      best: { forward: count(raw.best?.forward), reverse: count(raw.best?.reverse) },
      bestScore: count(raw.bestScore),
      bestChain: count(raw.bestChain),
      daily: {
        day: day(raw.daily?.day),
        results: Array.isArray(raw.daily?.results) ? raw.daily.results.map((r) => r === true) : [],
      },
      dailyStats: {
        last: day(raw.dailyStats?.last),
        streak: count(raw.dailyStats?.streak),
        best: count(raw.dailyStats?.best),
        played: count(raw.dailyStats?.played),
      },
      correct: count(raw.correct),
      rounds: count(raw.rounds),
      history: (Array.isArray(raw.history) ? raw.history : [])
        .filter((s) => s && typeof s === 'object' && count(s.at) > 0)
        .map((s) => ({
          at: s.at,
          direction: s.direction === 'reverse' ? ('reverse' as const) : ('forward' as const),
          maxSpan: count(s.maxSpan),
          threshold: typeof s.threshold === 'number' ? s.threshold : null,
          correct: count(s.correct),
          rounds: count(s.rounds),
        }))
        .slice(0, HISTORY_LIMIT),
    };
  } catch {
    return d;
  }
}

export function save(s: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Storage blocked or full: the game still works for this visit.
  }
}

export function addSession(s: Saved, session: Session) {
  s.history = [session, ...s.history].slice(0, HISTORY_LIMIT);
}

export function clearResults(s: Saved) {
  const d = defaults();
  Object.assign(s, {
    best: d.best, bestScore: 0, bestChain: 0, daily: d.daily, dailyStats: d.dailyStats, correct: 0, rounds: 0, history: [],
  });
}
