import '@fontsource-variable/archivo';
import './style.css';
import { DEFAULT_VOLUME, Sound } from './audio.ts';
import { blockColor, Board } from './board.ts';
import {
  boardRandom, currentStreak, DAILY_MISSES, dailyFinished, dailyLength, dailyMisses, dailySequence, dailySpan, dayDate,
  dayKey, newDaily, recordDaily, type Daily,
} from './daily.ts';
import { ProgressChart, progress } from './chart.ts';
import { advanceChain, chainTiming, extend, LIVES, newChain, START_CHAIN, type Chain } from './chain.ts';
import { Gags } from './gags.ts';
import {
  applyLang, detectLang, formatDate, formatFullDay, formatNumber, formatPercent, getLang, t, type Key,
} from './i18n.ts';
import { dropDigits, recallTitle, split } from './letters.ts';
import { Music } from './music.ts';
import {
  advance, DROPS_PER_SESSION, isFinished, makeSequence, newStaircase, stayAt, threshold, type Staircase,
} from './staircase.ts';
import { addSession, clearResults, load, save, type Direction, type Lang, type Mode, type Speed } from './store.ts';

const LIT_MS = 560;
const GAP_MS = 340;
/** Multiplies the playback times. The daily challenge ignores it, to stay equal for everyone. */
const PACE: Record<Speed, number> = { slow: 1.4, normal: 1, fast: 0.7 };
const READY_MS = 800;
const TAP_LIT_MS = 170;
/** Color chain moves to the next background each time the chain grows. */
const BACKDROPS = ['#2b1b52', '#123f5c', '#5a1846', '#0f4a3c', '#5e2a1a'];

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const saved = load();
const sound = new Sound();
sound.enabled = saved.sound;
sound.setVolume(saved.soundVolume);
const music = new Music(saved.music, saved.mode);
music.setVolume(saved.musicVolume);
applyLang(saved.lang ?? detectLang());
const board = new Board($('board'), document.querySelector('canvas')!);
const gags = new Gags(board);
gags.onHiccup = () => sound.hiccup();

type Phase = 'idle' | 'watch' | 'recall' | 'feedback' | 'choose';
let phase: Phase = 'idle';
let stairs: Staircase = newStaircase();
let chain: Chain = newChain();
let sequence: number[] = [];
let taps = 0;
let replayUsed = false;
let beatBest = false;
let status: Key = 'introForward';
let clearArmed = false;
/** Shown instead of the status during the tour of the gags. */
let caption: Key | null = null;
/** Bumped to cancel whatever timed step is in progress. */
let run = 0;
let interrupted = false;

const colorMode = () => saved.mode === 'color';
const classicMode = () => saved.mode === 'classic';
const dailyMode = () => saved.mode === 'daily';
const practising = () => classicMode() && saved.practice;
const reversed = () => classicMode() && saved.direction === 'reverse';

const today = () => dayKey(new Date());
/** A round in progress keeps its own date, even past midnight. */
const currentDaily = (): Daily =>
  phase !== 'idle' || saved.daily.day === today() ? saved.daily : newDaily(today());

function introKey(): Key {
  if (colorMode()) return 'introColor';
  if (dailyMode()) {
    const d = currentDaily();
    return dailyFinished(d) ? 'introDailyDone' : d.results.length ? 'introDailyResume' : 'introDaily';
  }
  return saved.practice ? 'introPractice' : reversed() ? 'introReverse' : 'introForward';
}

function startKey(): Key {
  if (!dailyMode()) return practising() ? 'startPractice' : 'start';
  const d = currentDaily();
  return dailyFinished(d) ? 'showResult' : d.results.length ? 'resumeDaily' : 'start';
}

async function wait(ms: number, id: number) {
  await new Promise((r) => setTimeout(r, ms));
  return id === run;
}

// ---------- Rendering ----------

function render() {
  const idle = phase === 'idle';
  if (idle) status = introKey();
  gags.allow(idle || phase === 'choose');
  if (!idle) caption = null;
  const text = t(caption ?? status);
  if ($('status').textContent !== text) $('status').textContent = text;
  $('status').dataset.tone = status.startsWith('miss') ? 'miss' : status === 'correct' || status === 'chooseNext' ? 'good' : '';

  $('label-best').textContent = t(colorMode() ? 'bestScore' : 'best');
  $('label-accuracy').textContent = t(colorMode() ? 'score' : dailyMode() ? 'streak' : 'accuracy');
  $('label-drops').textContent = t(classicMode() ? 'drops' : 'lives');
  if (colorMode()) {
    $('stat-length').textContent = String(idle ? START_CHAIN : sequence.length);
    $('stat-best').textContent = saved.bestScore ? formatNumber(saved.bestScore) : '–';
    $('stat-accuracy').textContent = formatNumber(chain.score);
    renderLives(chain.lives, LIVES);
  } else if (dailyMode()) {
    const d = currentDaily();
    // During feedback the round is already counted, so show the length just played.
    $('stat-length').textContent = String(
      dailyFinished(d) ? dailySpan(d) || '–' : idle ? dailyLength(d) : sequence.length,
    );
    $('stat-best').textContent = String(saved.dailyStats.best || '–');
    $('stat-accuracy').textContent = String(currentStreak(saved.dailyStats, today()));
    renderLives(DAILY_MISSES - dailyMisses(d), DAILY_MISSES);
  } else {
    // While choosing, show the length just recalled rather than the one on offer.
    $('stat-length').textContent = String(phase === 'choose' ? sequence.length : stairs.length);
    $('stat-best').textContent = String(saved.best[saved.direction] || '–');
    $('stat-accuracy').textContent = formatPercent(saved.correct, saved.rounds);
    $('stat-drops').textContent = saved.practice ? '–' : `${stairs.drops.length}/${DROPS_PER_SESSION}`;
  }
  renderTheme();
  music.duck(phase === 'watch');

  $('setup').hidden = !idle;
  $('running').hidden = idle;
  const choosing = phase === 'choose';
  $('stay').hidden = $('longer').hidden = !choosing;
  $('replay').hidden = !practising() || choosing;
  $<HTMLButtonElement>('replay').disabled = phase !== 'recall' || replayUsed;
  $('start').textContent = t(startKey());
  $('end').textContent = t(dailyMode() ? 'leaveDaily' : 'end');
  $<HTMLInputElement>('practice').checked = saved.practice;
  $<HTMLInputElement>('shift').checked = saved.shift;
  for (const el of document.querySelectorAll<HTMLElement>('.classic-only')) el.hidden = !classicMode();
  for (const el of document.querySelectorAll<HTMLInputElement>('[data-keys]')) el.checked = saved.keys;
  for (const b of document.querySelectorAll<HTMLElement>('button[data-mode]')) {
    b.setAttribute('aria-pressed', String(b.dataset.mode === saved.mode));
  }
  renderVolume('sound');
  renderVolume('music');
  for (const b of document.querySelectorAll<HTMLElement>('[data-speed]')) {
    b.setAttribute('aria-pressed', String(b.dataset.speed === saved.speed));
  }
  for (const b of document.querySelectorAll<HTMLElement>('[data-direction]')) {
    b.setAttribute('aria-pressed', String(b.dataset.direction === saved.direction));
  }
  for (const b of document.querySelectorAll<HTMLElement>('[data-lang]')) {
    b.setAttribute('aria-pressed', String(b.dataset.lang === getLang()));
  }
  renderPips();
  board.lock(phase !== 'recall');
}

type Channel = 'sound' | 'music';
const volumeOf = (c: Channel) => (c === 'sound' ? saved.soundVolume : saved.musicVolume);
const audible = (c: Channel) => saved[c] && volumeOf(c) > 0;

function renderVolume(c: Channel) {
  $(c).setAttribute('aria-pressed', String(audible(c)));
  const slider = $<HTMLInputElement>(`${c}-volume`);
  const percent = Math.round(volumeOf(c) * 100);
  const text = audible(c) ? formatPercent(percent, 100) : t('muted');
  slider.value = String(percent);
  slider.style.setProperty('--fill', `${percent}%`);
  slider.setAttribute('aria-valuetext', text);
  $(`${c}-value`).textContent = text;
}

function setChannel(c: Channel, on: boolean, volume = volumeOf(c)) {
  saved[c] = on;
  if (c === 'sound') {
    saved.soundVolume = volume;
    sound.enabled = on;
    sound.setVolume(volume);
  } else {
    saved.musicVolume = volume;
    music.setVolume(volume);
    music.setEnabled(on);
  }
  save(saved);
  render();
}

/** The header buttons. Turning a channel on from zero volume goes back to the default. */
const toggleChannel = (c: Channel) => setChannel(c, !audible(c), volumeOf(c) || DEFAULT_VOLUME);

function renderTheme() {
  const root = document.documentElement;
  root.dataset.theme = saved.mode;
  const step = phase === 'idle' ? 0 : Math.max(0, sequence.length - START_CHAIN);
  const backdrop = BACKDROPS[step % BACKDROPS.length]!;
  if (colorMode()) root.style.setProperty('--bg', backdrop);
  else root.style.removeProperty('--bg');
  document.querySelector('meta[name="theme-color"]')!.setAttribute('content', colorMode() ? backdrop : '#1b1e26');
}

function renderLives(lives: number, total: number) {
  const text = document.createElement('span');
  text.className = 'sr-only';
  text.textContent = t('livesLeft', { n: lives, total });
  const hearts = Array.from({ length: total }, (_, i) => {
    const heart = document.createElement('i');
    heart.className = i < lives ? 'heart' : 'heart lost';
    return heart;
  });
  $('stat-drops').replaceChildren(text, ...hearts);
}

function renderPips() {
  const pips = $('pips');
  const total = phase === 'idle' ? 0 : sequence.length;
  while (pips.childElementCount > total) pips.lastElementChild!.remove();
  while (pips.childElementCount < total) pips.append(document.createElement('i'));
  // Reverse recall fills from the right, mirroring the order being recalled.
  ([...pips.children] as HTMLElement[]).forEach((pip, i) => {
    const at = reversed() ? total - 1 - i : i;
    pip.classList.toggle('done', at < taps);
    pip.style.background = colorMode() && at < taps ? blockColor(sequence[at]!) : '';
  });
  pips.setAttribute('aria-label', total ? t('progress', { n: taps, total }) : '');
}

function setPhase(next: Phase, message?: Key) {
  phase = next;
  if (message) status = message;
  render();
}

// ---------- Game flow ----------

function start(viaKeyboard = false) {
  sound.unlock();
  stairs = newStaircase();
  chain = newChain();
  beatBest = false;
  if (colorMode()) {
    // The layout stays put for the whole run, because the chain carries over.
    board.arrange(true);
    sequence = [];
    while (sequence.length < START_CHAIN) sequence = extend(sequence, board.count);
    board.clear();
    void playback(++run);
  } else if (dailyMode()) {
    saved.daily = currentDaily();
    if (dailyFinished(saved.daily)) {
      showResult();
      return;
    }
    // One layout for the whole day, whatever the Move blocks setting says.
    board.arrange(true, boardRandom(saved.daily.day));
    nextDailyRound(++run);
  } else {
    void nextRound();
  }
  if (viaKeyboard || saved.keys) board.focusFirst();
}

async function nextRound() {
  const id = ++run;
  board.clear();
  board.arrange(saved.shift);
  sequence = makeSequence(stairs.length, board.count);
  replayUsed = false;
  await playback(id);
}

function nextDailyRound(id: number) {
  sequence = dailySequence(saved.daily, board.count);
  void playback(id);
}

async function playback(id: number, message: Key = 'watch') {
  taps = 0;
  board.clear();
  setPhase('watch', message);
  if (document.hidden || document.querySelector('dialog[open]')) {
    interrupted = true;
    return;
  }
  if (!(await wait(READY_MS, id))) return;
  const { lit, gap } = colorMode() ? chainTiming(sequence.length) : { lit: LIT_MS, gap: GAP_MS };
  const pace = dailyMode() ? 1 : PACE[saved.speed];
  for (const block of sequence) {
    board.light(block, true);
    sound.block(block);
    if (!(await wait(lit * pace, id))) return;
    board.light(block, false);
    if (!(await wait(gap * pace, id))) return;
  }
  setPhase('recall', reversed() ? 'recallReverse' : 'recallForward');
}

board.onTap = (index) => {
  if (phase !== 'recall') return;
  sound.unlock();
  const at = reversed() ? sequence.length - 1 - taps : taps;
  const expected = sequence[at]!;
  if (index !== expected) {
    void finishRound(false, index, expected);
    return;
  }
  taps++;
  sound.block(index);
  board.light(index, true);
  board.burst(index);
  setTimeout(() => board.light(index, false), TAP_LIT_MS);
  if (taps === sequence.length) void finishRound(true);
  else renderPips();
};

async function showMiss(message: Key, tapped: number, expected: number, id: number) {
  setPhase('feedback', message);
  sound.miss();
  board.mark(tapped, 'wrong');
  board.mark(expected, 'expected');
  board.light(expected, true);
  if (!(await wait(1900, id))) return false;
  board.clear();
  return wait(250, id);
}

async function finishColorRound(ok: boolean, tapped: number, expected: number) {
  const id = ++run;
  chain = advanceChain(chain, sequence.length, ok);
  if (chain.score > saved.bestScore) {
    saved.bestScore = chain.score;
    beatBest = true;
  }
  saved.bestChain = Math.max(saved.bestChain, chain.longest);
  save(saved);

  if (!ok) {
    const over = chain.lives <= 0;
    if (!(await showMiss(over ? 'missEnd' : 'missLife', tapped, expected, id))) return;
    if (over) finishSession();
    else await playback(id);
    return;
  }
  setPhase('feedback', 'correct');
  if (!(await wait(300, id))) return;
  sound.success();
  board.celebrate();
  if (!(await wait(800, id))) return;
  sequence = extend(sequence, board.count);
  await playback(id, 'grow');
}

async function finishDailyRound(ok: boolean, tapped: number, expected: number) {
  const id = ++run;
  // Saved before the feedback, so reloading cannot take a miss back.
  saved.daily = { ...saved.daily, results: [...saved.daily.results, ok] };
  const over = dailyFinished(saved.daily);
  if (over) {
    beatBest = dailySpan(saved.daily) > saved.dailyStats.best;
    saved.dailyStats = recordDaily(saved.dailyStats, saved.daily);
  }
  save(saved);

  if (ok) {
    setPhase('feedback', 'correct');
    if (!(await wait(380, id))) return;
    sound.success();
    if (!(await wait(720, id))) return;
  } else if (!(await showMiss(over ? 'missEnd' : 'missRetry', tapped, expected, id))) return;
  if (over) finishSession();
  else nextDailyRound(id);
}

async function finishRound(ok: boolean, tapped = -1, expected = -1) {
  if (colorMode()) return finishColorRound(ok, tapped, expected);
  if (dailyMode()) return finishDailyRound(ok, tapped, expected);
  const id = ++run;
  const before = stairs;
  stairs = advance(before, ok);
  const over = !saved.practice && isFinished(stairs);

  if (!saved.practice) {
    saved.rounds++;
    if (ok) saved.correct++;
    if (stairs.maxSpan > saved.best[saved.direction]) {
      saved.best[saved.direction] = stairs.maxSpan;
      beatBest = true;
    }
    save(saved);
  }

  if (ok) {
    setPhase('feedback', 'correct');
    if (!(await wait(380, id))) return;
    sound.success();
    if (!(await wait(720, id))) return;
    // The player decides what comes next: see the #stay and #longer buttons.
    const boardHadFocus = $('board').contains(document.activeElement);
    setPhase('choose', 'chooseNext');
    gags.celebrate();
    if (boardHadFocus || saved.keys) $('longer').focus({ preventScroll: true });
    return;
  } else {
    const dropped = stairs.drops.length > before.drops.length;
    const message = over ? 'missEnd' : dropped && stairs.length < before.length ? 'missDrop' : 'missRetry';
    if (!(await showMiss(message, tapped, expected, id))) return;
  }
  if (over) finishSession();
  else await nextRound();
}

function choose(longer: boolean, viaKeyboard: boolean) {
  if (phase !== 'choose') return;
  // advance() already moved up a block; staying takes that back.
  if (!longer) stairs = stayAt(stairs, sequence.length);
  void nextRound();
  if (viaKeyboard || saved.keys) board.focusFirst();
}

function finishSession() {
  run++;
  interrupted = false;
  board.clear();
  const s = stairs;
  const record = colorMode()
    ? chain.rounds > 0
    : dailyMode() ? dailyFinished(saved.daily) : !saved.practice && s.rounds > 0;
  if (record && classicMode()) {
    addSession(saved, {
      at: Date.now(),
      direction: saved.direction,
      maxSpan: s.maxSpan,
      threshold: threshold(s),
      correct: s.correct,
      rounds: s.rounds,
    });
    save(saved);
  }
  taps = 0;
  shown = s;
  shownChain = chain;
  stairs = newStaircase();
  chain = newChain();
  setPhase('idle');
  if (record) {
    showResult();
  } else {
    $('start').focus({ preventScroll: true });
  }
}

let shown: Staircase = stairs;
let shownChain: Chain = chain;

function showResult() {
  renderResult();
  $<HTMLDialogElement>('result').showModal();
}

function renderResult() {
  const color = colorMode();
  const daily = dailyMode();
  const limit = threshold(shown);
  $('result-title').textContent = daily
    ? t('dailyTitle', { date: formatFullDay(dayDate(saved.daily.day)) })
    : t(color ? 'gameOver' : 'resultTitle');
  $('result-best').textContent = t(color ? 'newBestScore' : 'newBest');
  $('result-best').hidden = !beatBest;
  const figures: [Key, string][] = color
    ? [
        ['score', formatNumber(shownChain.score)],
        ['longestChain', String(shownChain.longest || '–')],
        ['bestScore', formatNumber(saved.bestScore)],
      ]
    : daily
    ? [
        ['maxSpan', String(dailySpan(saved.daily) || '–')],
        ['streak', String(currentStreak(saved.dailyStats, saved.daily.day))],
        ['best', String(saved.dailyStats.best || '–')],
      ]
    : [
        ['maxSpan', String(shown.maxSpan || '–')],
        ['threshold', limit === null ? '–' : formatNumber(limit)],
        ['accuracy', formatPercent(shown.correct, shown.rounds)],
      ];
  figures.forEach(([label, value], i) => {
    $(`label-result-${i + 1}`).textContent = t(label);
    $(`result-${i + 1}`).textContent = value;
  });
  $('again').hidden = daily;
  $('share').hidden = $('result-marks').hidden = $('result-next').hidden = !daily;
  $('share').textContent = t('share');
  if (daily) {
    const missed = dailyMisses(saved.daily);
    $('result-marks').setAttribute('aria-label', t('roundMarks', { n: saved.daily.results.length - missed, missed }));
    $('result-marks').replaceChildren(
      ...saved.daily.results.map((ok) => {
        const mark = document.createElement('i');
        mark.textContent = ok ? '✓' : '✕';
        mark.classList.toggle('missed', !ok);
        return mark;
      }),
    );
  }
  $('result-drops').hidden = !classicMode() || !shown.drops.length;
  $('result-drops').textContent = t('missedTwice', { list: shown.drops.join(', ') });
}

/** Lengths and marks only, so sharing gives nothing away. */
async function shareDaily() {
  const d = saved.daily;
  const text = [
    `${document.title} · ${t('dailyTitle', { date: formatFullDay(dayDate(d.day)) })}`,
    t('shareText', { span: dailySpan(d) || '–', streak: currentStreak(saved.dailyStats, d.day) }),
    d.results.map((ok) => (ok ? '✅' : '❌')).join(''),
    location.origin + location.pathname,
  ].join('\n');
  try {
    // Phones get their share sheet; elsewhere the text goes to the clipboard.
    if (matchMedia('(pointer: coarse)').matches && 'share' in navigator) {
      await navigator.share({ text });
    } else {
      await navigator.clipboard.writeText(text);
      $('share').textContent = t('copied');
    }
  } catch (e) {
    if ((e as Error).name !== 'AbortError') $('share').textContent = t('shareFailed');
  }
}

const chart = new ProgressChart($('chart'), $('chart-tip'));
let chartDirection: Direction = saved.direction;

function renderProgress() {
  const points = progress(saved.history, chartDirection);
  const enough = points.filter((p) => p.span !== null || p.threshold !== null).length > 1;
  $('progress').hidden = !saved.history.length;
  $('progress-empty').hidden = enough;
  $('chart-card').hidden = !enough;
  $('chart').setAttribute('aria-label', t('progressLabel', { n: points.length }));
  for (const b of document.querySelectorAll<HTMLElement>('[data-chart]')) {
    b.setAttribute('aria-pressed', String(b.dataset.chart === chartDirection));
  }
  chart.show(enough ? points : []);
}

function renderHistory() {
  renderProgress();
  $('best-forward').textContent = String(saved.best.forward || '–');
  $('best-reverse').textContent = String(saved.best.reverse || '–');
  $('total-accuracy').textContent = formatPercent(saved.correct, saved.rounds);
  $('daily-best').textContent = String(saved.dailyStats.best || '–');
  $('daily-streak').textContent = String(currentStreak(saved.dailyStats, today()));
  $('daily-played').textContent = String(saved.dailyStats.played);
  $('best-score').textContent = saved.bestScore ? formatNumber(saved.bestScore) : '–';
  $('best-chain').textContent = String(saved.bestChain || '–');
  const empty = !saved.history.length;
  $('no-history').hidden = !empty;
  $('history-table').hidden = empty;
  $('clear').hidden = empty && !saved.rounds && !saved.bestScore && !saved.daily.results.length && !saved.dailyStats.played;
  $('clear').textContent = t(clearArmed ? 'clearConfirm' : 'clear');
  $('history-rows').replaceChildren(
    ...saved.history.map((s) => {
      const row = document.createElement('tr');
      for (const value of [
        formatDate(s.at),
        t(s.direction),
        String(s.maxSpan || '–'),
        s.threshold === null ? '–' : formatNumber(s.threshold),
        formatPercent(s.correct, s.rounds),
      ]) {
        row.insertCell().textContent = value;
      }
      return row;
    }),
  );
}

// ---------- Interruptions ----------

// A sequence playing behind a dialog or in a hidden tab would be missed, so it starts over afterwards.
function interrupt() {
  if (phase !== 'watch') return;
  run++;
  interrupted = true;
  board.clear();
}

function resume() {
  if (!interrupted || document.hidden || document.querySelector('dialog[open]')) return;
  interrupted = false;
  void playback(++run);
}

document.addEventListener('visibilitychange', () => {
  sound.pause(document.hidden);
  if (document.hidden) interrupt();
  else {
    resume();
    // A new daily challenge may have arrived in the meantime.
    if (phase === 'idle') render();
  }
});

// The result dialog can open by timer; dialogs opened by the player pause playback.
function openDialog(id: string) {
  interrupt();
  $<HTMLDialogElement>(id).showModal();
}

for (const dialog of document.querySelectorAll('dialog')) {
  dialog.addEventListener('close', resume);
  dialog.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    if (target === dialog || target.closest('[data-close]')) dialog.close();
  });
}

// ---------- Controls ----------

$('start').addEventListener('click', (e) => start(e.detail === 0));
$('again').addEventListener('click', (e) => {
  $<HTMLDialogElement>('result').close();
  start(e.detail === 0);
});
$('share').addEventListener('click', () => void shareDaily());
$('end').addEventListener('click', finishSession);
$('stay').addEventListener('click', (e) => choose(false, e.detail === 0));
$('longer').addEventListener('click', (e) => choose(true, e.detail === 0));
$('replay').addEventListener('click', () => {
  if (phase !== 'recall' || replayUsed) return;
  replayUsed = true;
  void playback(++run);
});

$('sound').addEventListener('click', () => {
  toggleChannel('sound');
  if (saved.sound) {
    sound.unlock();
    if (phase === 'idle') sound.block(5);
  }
});
$('music').addEventListener('click', () => toggleChannel('music'));
for (const c of ['sound', 'music'] as const) {
  const slider = $<HTMLInputElement>(`${c}-volume`);
  // Moving a slider also turns a muted channel back on.
  slider.addEventListener('input', () => setChannel(c, true, slider.valueAsNumber / 100));
}
// A block tone when the slider settles, to judge the new level by.
$('sound-volume').addEventListener('change', () => {
  sound.unlock();
  sound.block(5);
});
for (const b of document.querySelectorAll<HTMLElement>('[data-speed]')) {
  b.addEventListener('click', () => {
    saved.speed = b.dataset.speed as Speed;
    save(saved);
    render();
  });
}
// Browsers only allow audio after an interaction, so music begins with the first one.
for (const type of ['click', 'keydown']) {
  document.addEventListener(type, () => music.attach(sound.unlock()), { capture: true });
}

for (const input of document.querySelectorAll<HTMLInputElement>('[data-keys]')) {
  input.addEventListener('change', () => {
    saved.keys = input.checked;
    save(saved);
    board.setKeys(saved.keys);
    render();
  });
}
document.addEventListener('keydown', (e) => {
  if (!saved.keys || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
  if (document.querySelector('dialog[open]')) return;
  if (e.key === 'Escape' && phase !== 'idle') finishSession();
  else if (board.pressKey(e.key)) e.preventDefault();
});

for (const b of document.querySelectorAll<HTMLElement>('[data-chart]')) {
  b.addEventListener('click', () => {
    chartDirection = b.dataset.chart as Direction;
    renderProgress();
  });
}

// Chrome and Edge offer an install prompt; elsewhere the help text points to the browser menu.
let installPrompt: (Event & { prompt(): Promise<unknown> }) | null = null;
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e as Event & { prompt(): Promise<unknown> };
  $('install').hidden = false;
});
$('install').addEventListener('click', () => {
  void installPrompt?.prompt();
  // A prompt can only be shown once; the browser sends a new event if it is dismissed.
  installPrompt = null;
  $('install').hidden = true;
});

function setMode(mode: Mode) {
  gags.fiddle();
  saved.mode = mode;
  save(saved);
  music.setMode(mode);
  board.setColorful(colorMode());
  render();
}
for (const b of document.querySelectorAll<HTMLElement>('button[data-mode]')) {
  b.addEventListener('click', () => setMode(b.dataset.mode as Mode));
}

$('open-settings').addEventListener('click', () => openDialog('settings'));
$('open-help').addEventListener('click', () => openDialog('help'));
$('open-history').addEventListener('click', () => {
  clearArmed = false;
  // Open on the current recall order, unless only the other one has results.
  const other = saved.direction === 'forward' ? 'reverse' : 'forward';
  chartDirection = progress(saved.history, saved.direction).length ? saved.direction : other;
  renderHistory();
  openDialog('history');
});
$('clear').addEventListener('click', () => {
  if (clearArmed) {
    clearResults(saved);
    save(saved);
    render();
  }
  clearArmed = !clearArmed;
  renderHistory();
});

for (const b of document.querySelectorAll<HTMLElement>('[data-direction]')) {
  b.addEventListener('click', () => {
    gags.fiddle();
    saved.direction = b.dataset.direction as Direction;
    save(saved);
    render();
  });
}
for (const b of document.querySelectorAll<HTMLElement>('[data-lang]')) {
  b.addEventListener('click', () => {
    saved.lang = b.dataset.lang as Lang;
    save(saved);
    applyLang(saved.lang);
    board.relabel();
    render();
  });
}
$<HTMLInputElement>('practice').addEventListener('change', (e) => {
  gags.fiddle();
  saved.practice = (e.target as HTMLInputElement).checked;
  save(saved);
  render();
});
$<HTMLInputElement>('shift').addEventListener('change', (e) => {
  gags.fiddle();
  saved.shift = (e.target as HTMLInputElement).checked;
  save(saved);
  board.arrange(saved.shift);
  render();
});

board.arrange(saved.shift);
board.setColorful(colorMode());
board.setKeys(saved.keys);
void document.fonts.ready.then(() => board.setKeys(saved.keys));
render();

const title = split(document.querySelector('h1')!);
document.querySelector('h1')!.addEventListener('click', () => {
  if (phase === 'idle') void recallTitle(title);
});
$('version').textContent = __APP_VERSION__;
const digits = split($('version'));
$('version').addEventListener('click', () => void dropDigits(digits));

/** Every gag in a row, at ?showgags=true. Starting a game ends it. */
async function tour() {
  const shows: [Key, number, () => void][] = [
    ['gagEyes', 5, () => gags.play('eyes')],
    ['gagHiccup', 5, () => gags.play('hiccup')],
    ['gagDizzy', 4.5, () => gags.play('dizzy')],
    ['gagSneak', 7, () => gags.play('sneak')],
    ['gagCaught', 3, () => gags.play('leave')],
    ['gagCat', 10, () => gags.play('cat')],
    ['gagLeave', 4, () => gags.play('leave')],
    ['gagPenguin', 4, () => gags.play('penguin')],
    ['gagTitle', 5.5, () => void recallTitle(title)],
    ['gagVersion', 5, () => {
      $<HTMLDialogElement>('help').showModal();
      $('version').scrollIntoView({ block: 'center' });
      void dropDigits(digits);
    }],
    ['gagSanta', 3, () => gags.play('santa')],
    ['gagStudent', 3, () => gags.play('student')],
    ['gagFlowers', 3, () => gags.play('flowers')],
    ['gagTophat', 3, () => gags.play('tophat')],
    ['gagNight', 4, () => gags.play('nightcap')],
  ];
  // The fixed layout always has room for a walk.
  board.arrange(false);
  gags.tour(true);
  for (const [key, seconds, play] of shows) {
    caption = key;
    render();
    play();
    await new Promise((r) => setTimeout(r, seconds * 1000));
    if (key === 'gagVersion') $<HTMLDialogElement>('help').close();
    if (!caption) break;
  }
  caption = null;
  gags.tour(false);
  if (phase === 'idle') board.arrange(saved.shift);
  render();
}
if (new URLSearchParams(location.search).get('showgags') === 'true') void tour();
