import { formatDate, formatDay, formatNumber, t, type Key } from './i18n.ts';
import type { Direction, Session } from './store.ts';

export interface Point {
  at: number;
  span: number | null;
  threshold: number | null;
}

/** Sessions for one recall order, oldest first. A span of 0 means nothing was recalled. */
export const progress = (history: readonly Session[], direction: Direction): Point[] =>
  history
    .filter((s) => s.direction === direction)
    .map((s) => ({ at: s.at, span: s.maxSpan || null, threshold: s.threshold }))
    .sort((a, b) => a.at - b.at);

/** Whole-number ticks around the data, at most six of them. */
export function ticks(values: readonly number[]): number[] {
  const low = Math.max(0, Math.floor(Math.min(...values)) - 1);
  const high = Math.ceil(Math.max(...values)) + 1;
  const step = Math.ceil((high - low) / 5);
  const out: number[] = [];
  for (let v = low; v < high + step; v += step) out.push(v);
  return out;
}

const SERIES = [
  { field: 'threshold', label: 'threshold' },
  { field: 'span', label: 'maxSpan' },
] as const satisfies { field: 'span' | 'threshold'; label: Key }[];

const HEIGHT = 190;
const PAD = { left: 30, right: 34, top: 14, bottom: 26 };
/** Above this many sessions only the last point keeps its marker. */
const MARKER_LIMIT = 20;

function svg(name: string, attrs: Record<string, string | number>, parent: Element, text?: string) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  if (text !== undefined) el.textContent = text;
  parent.append(el);
  return el;
}

/** Longest span and threshold per session. The history table holds the same numbers. */
export class ProgressChart {
  private points: Point[] = [];
  private xs: number[] = [];
  private selected = -1;
  private host: HTMLElement;
  private tip: HTMLElement;
  private crosshair?: Element;

  constructor(host: HTMLElement, tip: HTMLElement) {
    this.host = host;
    this.tip = tip;
    new ResizeObserver(() => this.draw()).observe(host);
    const point = (e: PointerEvent) => {
      const x = e.clientX - host.getBoundingClientRect().left;
      let best = 0;
      this.xs.forEach((at, i) => {
        if (Math.abs(at - x) < Math.abs(this.xs[best]! - x)) best = i;
      });
      this.select(best);
    };
    host.addEventListener('pointermove', point);
    host.addEventListener('pointerdown', point);
    host.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && this.select(-1));
    host.addEventListener('focus', () => {
      if (this.selected < 0 && host.matches(':focus-visible')) this.select(this.points.length - 1);
    });
    host.addEventListener('blur', () => this.select(-1));
    host.addEventListener('keydown', (e) => {
      const last = this.points.length - 1;
      const now = this.selected < 0 ? last : this.selected;
      const to = { ArrowLeft: now - 1, ArrowRight: now + 1, Home: 0, End: last }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      this.select(Math.min(last, Math.max(0, to)));
    });
  }

  show(points: Point[]) {
    this.points = points;
    this.draw();
  }

  private draw() {
    this.host.replaceChildren();
    this.select(-1);
    const { points } = this;
    const width = this.host.clientWidth;
    const values = points.flatMap((p) => [p.span, p.threshold]).filter((v) => v !== null);
    if (!width || !values.length) return;

    const scale = ticks(values);
    const low = scale[0]!;
    const high = scale.at(-1)!;
    const bottom = HEIGHT - PAD.bottom;
    const plot = width - PAD.left - PAD.right;
    const y = (v: number) => bottom - ((v - low) / (high - low)) * (bottom - PAD.top);
    this.xs = points.map((_, i) => PAD.left + (points.length > 1 ? (i / (points.length - 1)) * plot : plot / 2));

    const root = svg('svg', { width, height: HEIGHT, 'aria-hidden': 'true' }, this.host);
    for (const v of scale) {
      svg('line', { class: 'grid', x1: PAD.left, x2: width - PAD.right, y1: y(v), y2: y(v) }, root);
      svg('text', { x: PAD.left - 10, y: y(v) + 4, 'text-anchor': 'end' }, root, formatNumber(v));
    }
    const first = formatDay(points[0]!.at);
    const last = formatDay(points.at(-1)!.at);
    svg('text', { x: PAD.left, y: HEIGHT - 6 }, root, first);
    if (last !== first) svg('text', { x: width - PAD.right, y: HEIGHT - 6, 'text-anchor': 'end' }, root, last);
    this.crosshair = svg('line', { class: 'crosshair', y1: PAD.top, y2: bottom, visibility: 'hidden' }, root);

    let labelled = Infinity;
    for (const { field } of [...SERIES].reverse()) {
      // The span label comes first; the threshold label is dropped if it would collide.
      const end = points.at(-1)![field];
      if (end === null || Math.abs(y(end) - labelled) < 15) continue;
      labelled = y(end);
      svg('text', { class: 'value', x: width - PAD.right + 10, y: labelled + 4 }, root, formatNumber(end));
    }

    for (const { field } of SERIES) {
      let path = '';
      points.forEach((p, i) => {
        const v = p[field];
        // Sessions ended early have no threshold, so the line breaks there.
        if (v !== null) path += `${i && points[i - 1]![field] !== null ? 'L' : 'M'}${this.xs[i]} ${y(v)}`;
      });
      if (!path) continue;
      svg('path', { class: `line ${field}`, d: path }, root);
      points.forEach((p, i) => {
        const v = p[field];
        if (v === null) return;
        const alone = (points[i - 1]?.[field] ?? null) === null && (points[i + 1]?.[field] ?? null) === null;
        if (points.length > MARKER_LIMIT && i < points.length - 1 && !alone) return;
        const x = this.xs[i]!;
        if (field === 'span') svg('circle', { class: 'dot span', cx: x, cy: y(v), r: 5 }, root);
        else svg('path', { class: 'dot threshold', d: `M${x} ${y(v) - 7}l7 7-7 7-7-7z` }, root);
      });
    }
  }

  private select(index: number) {
    this.selected = index;
    const point = this.points[index];
    this.tip.hidden = !point;
    this.crosshair?.setAttribute('visibility', point ? 'visible' : 'hidden');
    if (!point) return;
    const x = this.xs[index]!;
    this.crosshair?.setAttribute('x1', String(x));
    this.crosshair?.setAttribute('x2', String(x));

    const date = document.createElement('p');
    date.textContent = formatDate(point.at);
    const rows = [...SERIES].reverse().map(({ field, label }) => {
      const row = document.createElement('div');
      const key = document.createElement('i');
      key.className = `key ${field}`;
      const value = document.createElement('b');
      const v = point[field];
      value.textContent = v === null ? '–' : formatNumber(v);
      row.append(key, value, ` ${t(label)}`);
      return row;
    });
    this.tip.replaceChildren(date, ...rows);
    // Sits beside the crosshair, on whichever side has room.
    const right = x < this.host.clientWidth / 2;
    this.tip.style.left = right ? `${x + 12}px` : 'auto';
    this.tip.style.right = right ? 'auto' : `${this.host.clientWidth - x + 12}px`;
  }
}
