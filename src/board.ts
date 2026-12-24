import { t } from './i18n.ts';
import { shuffled } from './staircase.ts';

const MAX_BLOCKS = 12;
const MIN_BLOCKS = 9;

/** A place in a 4x3 grid (3x4 in portrait) plus a -1..1 nudge inside the cell. */
interface Slot {
  col: number;
  row: number;
  dx: number;
  dy: number;
}

interface Block {
  x: number;
  y: number;
  tx: number;
  ty: number;
  scale: number;
  glow: number;
  press: number;
  lit: boolean;
  down: boolean;
  mark: '' | 'wrong' | 'expected';
  markLevel: number;
}

type Rgb = [number, number, number];
const TOP: Rgb = [66, 74, 93];
const SIDE: Rgb = [38, 43, 55];
const LIT_TOP: Rgb = [169, 212, 255];
const LIT_SIDE: Rgb = [88, 131, 176];
const WRONG_TOP: Rgb = [240, 106, 94];
const WRONG_SIDE: Rgb = [146, 54, 50];

const mix = (a: Rgb, b: Rgb, k: number): Rgb => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];
const css = (c: Rgb) => `rgb(${c.map(Math.round).join(' ')})`;

const FIXED: Slot[] = (
  [
    [0, 0, 0.5, 0.2], [1, 0, 0.3, -0.7], [2, 0, 0.6, 0.6], [3, 0, 0.1, -0.3],
    [0, 1, -0.6, 0.3], [1, 1, 0.4, 0.5], [3, 1, -0.5, 0.4],
    [0, 2, 0.7, 0.3], [2, 2, -0.6, -0.2], [3, 2, 0.4, 0.5],
  ] as const
).map(([col, row, dx, dy]) => ({ col, row, dx, dy }));

function randomSlots(): Slot[] {
  const count = MIN_BLOCKS + Math.floor(Math.random() * (MAX_BLOCKS - MIN_BLOCKS + 1));
  const cells = shuffled(Array.from({ length: 12 }, (_, i) => i)).slice(0, count);
  return cells
    .sort((a, b) => a - b)
    .map((c) => ({
      col: c % 4,
      row: Math.floor(c / 4),
      dx: Math.random() * 2 - 1,
      dy: Math.random() * 2 - 1,
    }));
}

export class Board {
  onTap: (index: number) => void = () => {};
  private slots: Slot[] = FIXED;
  private blocks: Block[] = [];
  private buttons: HTMLButtonElement[] = [];
  private ctx: CanvasRenderingContext2D;
  private size = 0;
  private frame = 0;
  private last = 0;
  private locked = true;
  private calm = matchMedia('(prefers-reduced-motion: reduce)');
  private host: HTMLElement;
  private canvas: HTMLCanvasElement;

  constructor(host: HTMLElement, canvas: HTMLCanvasElement) {
    this.host = host;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    for (let i = 0; i < MAX_BLOCKS; i++) {
      this.blocks.push({
        x: 0, y: 0, tx: 0, ty: 0, scale: 0, glow: 0, press: 0,
        lit: false, down: false, mark: '', markLevel: 0,
      });
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'block';
      b.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        // Touch captures the pointer; release it so quick two-finger play stays independent.
        if (b.hasPointerCapture(e.pointerId)) b.releasePointerCapture(e.pointerId);
        this.tap(i);
      });
      // detail 0 means keyboard or assistive technology; pointers were handled above.
      b.addEventListener('click', (e) => e.detail === 0 && this.tap(i));
      b.addEventListener('contextmenu', (e) => e.preventDefault());
      b.addEventListener('keydown', (e) => this.arrow(e, i));
      host.append(b);
      this.buttons.push(b);
    }
    addEventListener('pointerup', () => this.release());
    addEventListener('pointercancel', () => this.release());
    new ResizeObserver(() => this.place(true)).observe(host);
    this.place(true);
    this.relabel();
    this.lock(true);
  }

  get count() {
    return this.slots.length;
  }

  relabel() {
    this.buttons.forEach((b, i) => b.setAttribute('aria-label', t('block', { n: i + 1 })));
  }

  arrange(shift: boolean) {
    this.slots = shift ? randomSlots() : FIXED;
    this.place(this.calm.matches);
  }

  lock(on: boolean) {
    this.locked = on;
    this.host.classList.toggle('locked', on);
    for (const b of this.buttons) b.setAttribute('aria-disabled', String(on));
  }

  focusFirst() {
    this.buttons[0]!.focus();
  }

  light(index: number, on: boolean) {
    this.blocks[index]!.lit = on;
    this.wake();
  }

  mark(index: number, mark: 'wrong' | 'expected') {
    this.blocks[index]!.mark = mark;
    this.wake();
  }

  clear() {
    for (const b of this.blocks) {
      b.lit = false;
      b.down = false;
      b.mark = '';
    }
    this.wake();
  }

  private tap(index: number) {
    if (this.locked) return;
    const block = this.blocks[index]!;
    block.down = true;
    setTimeout(() => {
      block.down = false;
      this.wake();
    }, 160);
    this.onTap(index);
    this.wake();
  }

  private release() {
    for (const b of this.blocks) b.down = false;
    this.wake();
  }

  private arrow(e: KeyboardEvent, from: number) {
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!dir) return;
    e.preventDefault();
    const a = this.blocks[from]!;
    let best = -1;
    let bestCost = Infinity;
    for (let i = 0; i < this.count; i++) {
      const b = this.blocks[i]!;
      const along = (b.tx - a.tx) * dir[0]! + (b.ty - a.ty) * dir[1]!;
      const across = Math.abs((b.tx - a.tx) * dir[1]!) + Math.abs((b.ty - a.ty) * dir[0]!);
      const cost = along + across * 2;
      if (along > this.size * 0.3 && cost < bestCost) {
        best = i;
        bestCost = cost;
      }
    }
    if (best >= 0) this.buttons[best]!.focus();
  }

  /** Cell-based placement means blocks can never overlap, whatever the screen shape. */
  private place(snap: boolean) {
    const W = this.host.clientWidth;
    const H = this.host.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(devicePixelRatio || 1, 3);
    const pw = Math.round(W * dpr);
    const ph = Math.round(H * dpr);
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const portrait = H > W;
    const [cols, rows] = portrait ? [3, 4] : [4, 3];
    const rw = Math.min(W, H * 1.7);
    const rh = Math.min(H, W * 1.5);
    const cw = rw / cols;
    const ch = rh / rows;
    const size = Math.min(Math.min(cw, ch) * 0.62, 136);
    const gap = size * 0.24;
    const slackX = Math.max(0, (cw - size - gap) / 2);
    const slackY = Math.max(0, (ch - size - gap) / 2);
    this.size = size;

    this.blocks.forEach((b, i) => {
      const slot = this.slots[i];
      const button = this.buttons[i]!;
      button.hidden = !slot;
      if (!slot) {
        if (snap) b.scale = 0;
        return;
      }
      const [col, row, dx, dy] = portrait
        ? [slot.row, slot.col, slot.dy, slot.dx]
        : [slot.col, slot.row, slot.dx, slot.dy];
      b.tx = (W - rw) / 2 + (col + 0.5) * cw + dx * slackX;
      b.ty = (H - rh) / 2 + (row + 0.5) * ch + dy * slackY;
      if (snap || b.scale < 0.05) {
        b.x = b.tx;
        b.y = b.ty;
      }
      if (snap) b.scale = 1;
      const hit = size + gap * 0.8;
      button.style.width = button.style.height = `${hit}px`;
      button.style.transform = `translate(${b.tx - hit / 2}px, ${b.ty - hit / 2}px)`;
    });
    if (snap) this.draw();
    this.wake();
  }

  private wake() {
    if (this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    const dt = Math.min(250, Math.max(0, now - this.last));
    this.last = now;
    let moving = false;
    const ease = (from: number, to: number, tau: number, eps: number) => {
      const v = to + (from - to) * Math.exp(-dt / tau);
      if (Math.abs(v - to) < eps) return to;
      moving = true;
      return v;
    };
    this.blocks.forEach((b, i) => {
      b.x = ease(b.x, b.tx, 110, 0.1);
      b.y = ease(b.y, b.ty, 110, 0.1);
      b.scale = ease(b.scale, i < this.count ? 1 : 0, 90, 0.004);
      b.glow = ease(b.glow, b.lit ? 1 : 0, b.lit ? 45 : 130, 0.004);
      b.press = ease(b.press, b.down || b.lit ? 1 : 0, b.down || b.lit ? 22 : 75, 0.004);
      b.markLevel = ease(b.markLevel, b.mark ? 1 : 0, b.mark ? 60 : 140, 0.004);
    });
    this.draw();
    this.frame = moving ? requestAnimationFrame(this.tick) : 0;
  };

  private draw() {
    const { ctx } = this;
    ctx.clearRect(0, 0, this.host.clientWidth, this.host.clientHeight);
    for (const b of this.blocks) if (b.scale > 0.01) this.drawBlock(b);
  }

  private drawBlock(b: Block) {
    const { ctx } = this;
    const s = this.size * b.scale;
    const depth = s * 0.11;
    const radius = s * 0.13;
    const x = b.x - s / 2;
    const base = b.y - s / 2;
    const y = base - depth / 2 + depth * 0.7 * b.press;

    let top = mix(TOP, LIT_TOP, b.glow);
    let side = mix(SIDE, LIT_SIDE, b.glow);
    if (b.mark === 'wrong') {
      top = mix(top, WRONG_TOP, b.markLevel);
      side = mix(side, WRONG_SIDE, b.markLevel);
    }
    const shape = (px: number, py: number, w: number, h: number, r: number) => {
      ctx.beginPath();
      ctx.roundRect(px, py, w, h, r);
    };

    // Contact shadow
    ctx.fillStyle = 'rgb(0 0 0 / 0.26)';
    shape(x + s * 0.02, base + depth * 1.15, s * 0.98, s, radius);
    ctx.fill();

    // Side wall
    ctx.save();
    if (b.glow > 0.02) {
      ctx.shadowColor = `rgb(140 195 255 / ${0.42 * b.glow})`;
      ctx.shadowBlur = s * 0.38 * (devicePixelRatio || 1);
    }
    ctx.fillStyle = css(side);
    shape(x, y, s, s + (base + depth / 2 - y), radius);
    ctx.fill();
    ctx.restore();

    // Top face with a thin worn edge
    ctx.fillStyle = css(top);
    shape(x, y, s, s, radius);
    ctx.fill();
    ctx.strokeStyle = `rgb(255 255 255 / ${0.09 + 0.25 * b.glow})`;
    ctx.lineWidth = 1;
    shape(x + 0.5, y + 0.5, s - 1, s - 1, radius);
    ctx.stroke();

    if (b.markLevel > 0.02 && b.mark === 'expected') {
      const o = s * 0.09;
      ctx.strokeStyle = `rgb(238 242 248 / ${b.markLevel})`;
      ctx.lineWidth = Math.max(2, s * 0.03);
      shape(x - o, y - o, s + o * 2, s + o * 2 + depth, radius + o);
      ctx.stroke();
    }
    if (b.markLevel > 0.02 && b.mark === 'wrong') {
      const c = s * 0.14;
      ctx.strokeStyle = `rgb(56 14 14 / ${b.markLevel})`;
      ctx.lineWidth = Math.max(2.5, s * 0.05);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.x - c, y + s / 2 - c);
      ctx.lineTo(b.x + c, y + s / 2 + c);
      ctx.moveTo(b.x + c, y + s / 2 - c);
      ctx.lineTo(b.x - c, y + s / 2 + c);
      ctx.stroke();
    }
  }
}
