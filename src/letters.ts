/** The title that takes its own memory test, and the version number that will not stay put. */
import { shuffled } from './staircase.ts';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Wraps each letter for the eye and leaves the whole text for screen readers. Words stay in one piece. */
export function split(host: HTMLElement): HTMLElement[] {
  const text = host.textContent ?? '';
  const spoken = document.createElement('span');
  spoken.className = 'sr-only';
  spoken.textContent = text;
  const shown = document.createElement('span');
  shown.setAttribute('aria-hidden', 'true');
  const letters: HTMLElement[] = [];
  text.split(' ').forEach((word, i) => {
    if (i) shown.append(' ');
    const box = document.createElement('span');
    box.className = 'word';
    for (const c of word) {
      const letter = document.createElement('span');
      letter.textContent = c;
      box.append(letter);
      letters.push(letter);
    }
    shown.append(box);
  });
  host.replaceChildren(spoken, shown);
  return letters;
}

let busy = false;
async function alone(letters: HTMLElement[], play: () => Promise<void>) {
  if (busy) return;
  busy = true;
  try {
    await play();
  } catch {
    // Its dialog was closed halfway.
  }
  for (const el of letters) for (const a of el.getAnimations()) a.cancel();
  busy = false;
}

const go = (el: HTMLElement, frames: string[], duration: number, delay = 0) =>
  el.animate(frames.map((transform) => ({ transform })), { duration, delay, easing: 'ease-in-out', fill: 'both' }).finished;

/** The letters swap places and then have to remember where they were. Two of them get it wrong at first. */
export const recallTitle = (letters: HTMLElement[]) =>
  alone(letters, async () => {
    if (calm()) return;
    const boxes = letters.map((el) => el.getBoundingClientRect());
    const to = (i: number, j: number) => {
      const a = boxes[i]!;
      const b = boxes[j]!;
      return [b.left + b.width / 2 - a.left - a.width / 2, b.top - a.top] as const;
    };
    const at = ([x, y]: readonly [number, number], rise = 0, turn = 0) => `translate(${x}px, ${y + rise}px) rotate(${turn}deg)`;
    const order = shuffled(letters.map((_, i) => i));
    const mixed = letters.map((_, i) => to(i, order[i]!));
    await Promise.all(letters.map((el, i) => {
      const [x, y] = mixed[i]!;
      return go(el, ['none', at([x / 2, y / 2], i % 2 ? 14 : -14, 20), at(mixed[i]!)], 600, i * 25);
    }));
    await pause(900);
    const [a, b] = shuffled(letters.map((_, i) => i)) as [number, number];
    const home = letters.map((_, i) => (i === a ? to(a, b) : i === b ? to(b, a) : ([0, 0] as const)));
    await Promise.all(letters.map((el, i) => go(el, [at(mixed[i]!), at(home[i]!)], 500, i * 25)));
    await pause(700);
    // An awkward look around, and then quickly past each other.
    await Promise.all([a, b].map((i) => go(letters[i]!, [at(home[i]!), at(home[i]!, -5), at(home[i]!), at(home[i]!, -5), at(home[i]!)], 500)));
    await Promise.all([a, b].map((i, k) => go(letters[i]!, [at(home[i]!), at([home[i]![0] / 2, home[i]![1] / 2], k ? 14 : -14), 'none'], 450)));
  });

/** The digits fall in a heap and climb back up. */
export const dropDigits = (letters: HTMLElement[]) =>
  alone(letters, async () => {
    if (calm()) return;
    const heap = letters.map((_, i) => `translate(${((letters.length - 1) / 2 - i) * 4}px, 15px) rotate(${(Math.random() - 0.5) * 220}deg)`);
    await Promise.all(letters.map((el, i) => go(el, ['none', `translateY(-6px) rotate(${i * 9 - 20}deg)`, heap[i]!], 420, i * 60)));
    await pause(900);
    for (const [i, el] of letters.entries()) await go(el, [heap[i]!, 'translateY(-4px)', 'none'], 260);
  });
