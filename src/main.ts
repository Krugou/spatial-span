import '@fontsource-variable/archivo';
import './style.css';
import { Sound } from './audio.ts';
import { Board } from './board.ts';
import {
  applyLang, detectLang, formatDate, formatNumber, formatPercent, getLang, t, type Key,
} from './i18n.ts';
import {
  advance, DROPS_PER_SESSION, isFinished, makeSequence, newStaircase, stayAt, threshold, type Staircase,
} from './staircase.ts';
import { addSession, clearResults, load, save, type Direction, type Lang } from './store.ts';

const LIT_MS = 560;
const GAP_MS = 340;
const READY_MS = 800;
const TAP_LIT_MS = 170;

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const saved = load();
const sound = new Sound();
sound.enabled = saved.sound;
applyLang(saved.lang ?? detectLang());
const board = new Board($('board'), document.querySelector('canvas')!);

type Phase = 'idle' | 'watch' | 'recall' | 'feedback' | 'choose';
let phase: Phase = 'idle';
let stairs: Staircase = newStaircase();
let sequence: number[] = [];
let taps = 0;
let replayUsed = false;
let beatBest = false;
let status: Key = 'introForward';
let clearArmed = false;
/** Bumped to cancel whatever timed step is in progress. */
let run = 0;
let interrupted = false;

async function wait(ms: number, id: number) {
  await new Promise((r) => setTimeout(r, ms));
  return id === run;
}

// ---------- Rendering ----------

function render() {
  const idle = phase === 'idle';
  if (idle) {
    status = saved.practice ? 'introPractice' : saved.direction === 'reverse' ? 'introReverse' : 'introForward';
  }
  const text = t(status);
  if ($('status').textContent !== text) $('status').textContent = text;
  $('status').dataset.tone = status.startsWith('miss') ? 'miss' : status === 'correct' || status === 'chooseNext' ? 'good' : '';

  // While choosing, show the length just recalled rather than the one on offer.
  $('stat-length').textContent = String(phase === 'choose' ? sequence.length : stairs.length);
  $('stat-best').textContent = String(saved.best[saved.direction] || '–');
  $('stat-accuracy').textContent = formatPercent(saved.correct, saved.rounds);
  $('stat-drops').textContent = saved.practice ? '–' : `${stairs.drops.length}/${DROPS_PER_SESSION}`;

  $('setup').hidden = !idle;
  $('running').hidden = idle;
  const choosing = phase === 'choose';
  $('stay').hidden = $('longer').hidden = !choosing;
  $('replay').hidden = !saved.practice || choosing;
  $<HTMLButtonElement>('replay').disabled = phase !== 'recall' || replayUsed;
  $('start').textContent = t(saved.practice ? 'startPractice' : 'start');
  $<HTMLInputElement>('practice').checked = saved.practice;
  $<HTMLInputElement>('shift').checked = saved.shift;
  $('sound').setAttribute('aria-pressed', String(saved.sound));
  for (const b of document.querySelectorAll<HTMLElement>('[data-direction]')) {
    b.setAttribute('aria-pressed', String(b.dataset.direction === saved.direction));
  }
  for (const b of document.querySelectorAll<HTMLElement>('[data-lang]')) {
    b.setAttribute('aria-pressed', String(b.dataset.lang === getLang()));
  }
  renderPips();
  board.lock(phase !== 'recall');
}

function renderPips() {
  const pips = $('pips');
  const total = phase === 'idle' ? 0 : sequence.length;
  while (pips.childElementCount > total) pips.lastElementChild!.remove();
  while (pips.childElementCount < total) pips.append(document.createElement('i'));
  // Reverse recall fills from the right, mirroring the order being recalled.
  [...pips.children].forEach((pip, i) => {
    const at = saved.direction === 'reverse' ? total - 1 - i : i;
    pip.classList.toggle('done', at < taps);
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
  beatBest = false;
  void nextRound();
  if (viaKeyboard) board.focusFirst();
}

async function nextRound() {
  const id = ++run;
  board.clear();
  board.arrange(saved.shift);
  sequence = makeSequence(stairs.length, board.count);
  replayUsed = false;
  await playback(id);
}

async function playback(id: number) {
  taps = 0;
  board.clear();
  setPhase('watch', 'watch');
  if (document.hidden || document.querySelector('dialog[open]')) {
    interrupted = true;
    return;
  }
  if (!(await wait(READY_MS, id))) return;
  for (const block of sequence) {
    board.light(block, true);
    sound.block(block);
    if (!(await wait(LIT_MS, id))) return;
    board.light(block, false);
    if (!(await wait(GAP_MS, id))) return;
  }
  setPhase('recall', saved.direction === 'reverse' ? 'recallReverse' : 'recallForward');
}

board.onTap = (index) => {
  if (phase !== 'recall') return;
  sound.unlock();
  const at = saved.direction === 'reverse' ? sequence.length - 1 - taps : taps;
  const expected = sequence[at]!;
  if (index !== expected) {
    void finishRound(false, index, expected);
    return;
  }
  taps++;
  sound.block(index);
  board.light(index, true);
  setTimeout(() => board.light(index, false), TAP_LIT_MS);
  if (taps === sequence.length) void finishRound(true);
  else renderPips();
};

async function finishRound(ok: boolean, tapped = -1, expected = -1) {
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
    if (boardHadFocus) $('longer').focus({ preventScroll: true });
    return;
  } else {
    const dropped = stairs.drops.length > before.drops.length;
    setPhase('feedback', over ? 'missEnd' : dropped && stairs.length < before.length ? 'missDrop' : 'missRetry');
    sound.miss();
    board.mark(tapped, 'wrong');
    board.mark(expected, 'expected');
    board.light(expected, true);
    if (!(await wait(1900, id))) return;
    board.clear();
    if (!(await wait(250, id))) return;
  }
  if (over) finishSession();
  else await nextRound();
}

function choose(longer: boolean, viaKeyboard: boolean) {
  if (phase !== 'choose') return;
  // advance() already moved up a block; staying takes that back.
  if (!longer) stairs = stayAt(stairs, sequence.length);
  void nextRound();
  if (viaKeyboard) board.focusFirst();
}

function finishSession() {
  run++;
  interrupted = false;
  board.clear();
  const s = stairs;
  const record = !saved.practice && s.rounds > 0;
  if (record) {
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
  const finished = s;
  stairs = newStaircase();
  setPhase('idle');
  if (record) {
    shown = finished;
    renderResult();
    $<HTMLDialogElement>('result').showModal();
  } else {
    $('start').focus({ preventScroll: true });
  }
}

let shown: Staircase = stairs;

function renderResult() {
  const limit = threshold(shown);
  $('result-best').hidden = !beatBest;
  $('result-span').textContent = String(shown.maxSpan || '–');
  $('result-threshold').textContent = limit === null ? '–' : formatNumber(limit);
  $('result-accuracy').textContent = formatPercent(shown.correct, shown.rounds);
  $('result-drops').hidden = !shown.drops.length;
  $('result-drops').textContent = t('missedTwice', { list: shown.drops.join(', ') });
}

function renderHistory() {
  $('best-forward').textContent = String(saved.best.forward || '–');
  $('best-reverse').textContent = String(saved.best.reverse || '–');
  $('total-accuracy').textContent = formatPercent(saved.correct, saved.rounds);
  const empty = !saved.history.length;
  $('no-history').hidden = !empty;
  $('history-table').hidden = empty;
  $('clear').hidden = empty && !saved.rounds;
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

document.addEventListener('visibilitychange', () => (document.hidden ? interrupt() : resume()));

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
$('end').addEventListener('click', finishSession);
$('stay').addEventListener('click', (e) => choose(false, e.detail === 0));
$('longer').addEventListener('click', (e) => choose(true, e.detail === 0));
$('replay').addEventListener('click', () => {
  if (phase !== 'recall' || replayUsed) return;
  replayUsed = true;
  void playback(++run);
});

$('sound').addEventListener('click', () => {
  saved.sound = sound.enabled = !saved.sound;
  save(saved);
  render();
  if (saved.sound) {
    sound.unlock();
    if (phase === 'idle') sound.block(5);
  }
});
$('open-help').addEventListener('click', () => openDialog('help'));
$('open-history').addEventListener('click', () => {
  clearArmed = false;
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
  saved.practice = (e.target as HTMLInputElement).checked;
  save(saved);
  render();
});
$<HTMLInputElement>('shift').addEventListener('change', (e) => {
  saved.shift = (e.target as HTMLInputElement).checked;
  save(saved);
  board.arrange(saved.shift);
  render();
});

board.arrange(saved.shift);
render();
