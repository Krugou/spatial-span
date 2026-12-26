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

/** Where a block is on screen. */
export interface Spot {
  x: number;
  y: number;
}

/** Decorations drawn with the blocks. Drawing on a block uses its center as origin and its width as 1. */
export interface Stage {
  /** Returns whether it needs another frame. */
  step(ms: number): boolean;
  scatter(): void;
  pose(index: number): { dx: number; dy: number; turn: number } | null;
  drawUnder(g: CanvasRenderingContext2D, index: number): void;
  drawFace(g: CanvasRenderingContext2D, index: number, spot: Spot, size: number): void;
  drawTop(g: CanvasRenderingContext2D, index: number): void;
  drawOver(g: CanvasRenderingContext2D, spots: readonly Spot[], size: number, width: number, height: number): void;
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

// Color chain: every block has its own color and shape, so neither is needed alone.
const PALETTE: Rgb[] = [
  [255, 93, 93], [31, 195, 180], [255, 208, 46], [145, 96, 255], [53, 193, 107], [255, 95, 168],
  [53, 177, 255], [255, 145, 48], [216, 77, 240], [164, 217, 47], [79, 116, 255], [243, 227, 195],
];
/** Key labels mirror the block grid: four across in landscape, three in portrait. */
const KEYS_WIDE = 'QWERASDFZXCV';
const KEYS_TALL = '123QWEASDZXC';
const INK: Rgb = [18, 14, 30];
const WHITE: Rgb = [255, 255, 255];
export const blockColor = (index: number) => css(PALETTE[index % PALETTE.length]!);

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  age: number;
  life: number;
  size: number;
  color: string;
}

const mix = (a: Rgb, b: Rgb, k: number): Rgb => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];
function css(c: Rgb) {
  return `rgb(${c.map(Math.round).join(' ')})`;
}

const FIXED: Slot[] = (
  [
    [0, 0, 0.5, 0.2], [1, 0, 0.3, -0.7], [2, 0, 0.6, 0.6], [3, 0, 0.1, -0.3],
    [0, 1, -0.6, 0.3], [1, 1, 0.4, 0.5], [3, 1, -0.5, 0.4],
    [0, 2, 0.7, 0.3], [2, 2, -0.6, -0.2], [3, 2, 0.4, 0.5],
  ] as const
).map(([col, row, dx, dy]) => ({ col, row, dx, dy }));

function randomSlots(rnd: () => number): Slot[] {
  const count = MIN_BLOCKS + Math.floor(rnd() * (MAX_BLOCKS - MIN_BLOCKS + 1));
  const cells = shuffled(Array.from({ length: 12 }, (_, i) => i), rnd).slice(0, count);
  return cells
    .sort((a, b) => a - b)
    .map((c) => ({
      col: c % 4,
      row: Math.floor(c / 4),
      dx: rnd() * 2 - 1,
      dy: rnd() * 2 - 1,
    }));
}

export class Board {
  onTap: (index: number) => void = () => {};
  /** A tap while no answer is expected. */
  onPoke: (index: number) => void = () => {};
  stage: Stage | null = null;
  /** The grid on screen, and the cell each block is in. */
  private grid = { cols: 4, rows: 3, cw: 0, ch: 0, left: 0, top: 0 };
  private cells: { col: number; row: number }[] = [];
  private slots: Slot[] = FIXED;
  private blocks: Block[] = [];
  private buttons: HTMLButtonElement[] = [];
  private ctx: CanvasRenderingContext2D;
  private size = 0;
  private frame = 0;
  private last = 0;
  private locked = true;
  private colorful = false;
  private bits: Bit[] = [];
  private keysOn = false;
  private keys: string[] = [];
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
    this.buttons.forEach((b, i) => {
      const key = this.keysOn && this.keys[i];
      b.setAttribute('aria-label', key ? t('blockKey', { n: i + 1, key }) : t('block', { n: i + 1 }));
      if (key) b.setAttribute('aria-keyshortcuts', key);
      else b.removeAttribute('aria-keyshortcuts');
    });
  }

  arrange(shift: boolean, rnd: () => number = Math.random) {
    this.slots = shift ? randomSlots(rnd) : FIXED;
    this.stage?.scatter();
    this.place(this.calm.matches);
  }

  box() {
    return this.host.getBoundingClientRect();
  }

  /** The block nearest the bottom of the board. */
  lowest() {
    let best = 0;
    for (let i = 1; i < this.count; i++) if (this.blocks[i]!.ty > this.blocks[best]!.ty) best = i;
    return best;
  }

  /** One below the top row, where a hat has headroom. */
  hatBlock() {
    return Math.max(0, this.cells.findIndex((c) => c.row === 1));
  }

  /** A random block with an empty cell beside it, and the way there in block widths. */
  freeStep(): { index: number; dx: number; dy: number } | null {
    const { cols, rows, cw, ch, left, top } = this.grid;
    const bed = this.lowest();
    const steps = this.cells.flatMap(({ col, row }, index) =>
      index === bed ? [] : [[1, 0], [-1, 0], [0, 1], [0, -1]].flatMap(([x, y]) => {
        const c = col + x!;
        const r = row + y!;
        if (c < 0 || r < 0 || c >= cols || r >= rows || this.cells.some((o) => o.col === c && o.row === r)) return [];
        const b = this.blocks[index]!;
        return [{ index, dx: (left + (c + 0.5) * cw - b.tx) / this.size, dy: (top + (r + 0.5) * ch - b.ty) / this.size }];
      }),
    );
    return steps[Math.floor(Math.random() * steps.length)] ?? null;
  }

  setKeys(on: boolean) {
    this.keysOn = on;
    this.relabel();
    this.wake();
  }

  /** Taps the block labelled with this key. Returns whether there was one. */
  pressKey(key: string) {
    const index = this.keysOn ? this.keys.indexOf(key.toUpperCase()) : -1;
    if (index < 0) return false;
    if (!this.locked) this.buttons[index]!.focus();
    this.tap(index);
    return true;
  }

  setColorful(on: boolean) {
    this.colorful = on;
    this.bits = [];
    this.wake();
  }

  /** Confetti from one block. */
  burst(index: number, amount = 14) {
    const b = this.blocks[index]!;
    if (!this.colorful || this.calm.matches) return;
    for (let i = 0; i < amount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = this.size * (0.0014 + Math.random() * 0.0034);
      this.bits.push({
        x: b.x + Math.cos(angle) * this.size * 0.45,
        y: b.y + Math.sin(angle) * this.size * 0.45,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - this.size * 0.0012,
        spin: Math.random() * 6,
        age: 0,
        life: 500 + Math.random() * 500,
        size: this.size * (0.05 + Math.random() * 0.07),
        color: i % 3 ? blockColor(index) : '#fff',
      });
    }
    this.wake();
  }

  celebrate() {
    for (let i = 0; i < this.count; i++) this.burst(i, 9);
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
    if (this.locked) {
      this.onPoke(index);
      return;
    }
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
    const [cols, rows] = portrait ? ([3, 4] as const) : ([4, 3] as const);
    const rw = Math.min(W, H * 1.7);
    const rh = Math.min(H, W * 1.5);
    const cw = rw / cols;
    const ch = rh / rows;
    const size = Math.min(Math.min(cw, ch) * 0.62, 136);
    const gap = size * 0.24;
    const slackX = Math.max(0, (cw - size - gap) / 2);
    const slackY = Math.max(0, (ch - size - gap) / 2);
    this.size = size;
    this.keys = [];
    this.cells = [];
    this.grid = { cols, rows, cw, ch, left: (W - rw) / 2, top: (H - rh) / 2 };

    this.blocks.forEach((b, i) => {
      const slot = this.slots[i];
      const button = this.buttons[i]!;
      if (!slot && button === document.activeElement) this.focusFirst();
      button.hidden = !slot;
      if (!slot) {
        if (snap) b.scale = 0;
        return;
      }
      const [col, row, dx, dy] = portrait
        ? [slot.row, slot.col, slot.dy, slot.dx]
        : [slot.col, slot.row, slot.dx, slot.dy];
      this.keys[i] = (portrait ? KEYS_TALL : KEYS_WIDE)[row * cols + col]!;
      this.cells[i] = { col, row };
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
    this.relabel();
    if (snap) this.draw();
    this.wake();
  }

  wake() {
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
    for (const p of this.bits) {
      p.age += dt;
      p.vy += this.size * 0.0000065 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.bits = this.bits.filter((p) => p.age < p.life);
    if (this.bits.length) moving = true;
    if (this.stage?.step(dt)) moving = true;
    this.draw();
    this.frame = moving ? requestAnimationFrame(this.tick) : 0;
  };

  private draw() {
    const { ctx } = this;
    ctx.clearRect(0, 0, this.host.clientWidth, this.host.clientHeight);
    this.blocks.forEach((b, i) => {
      if (b.scale <= 0.01) return;
      const pose = this.stage?.pose(i);
      ctx.save();
      if (pose) {
        ctx.translate(b.x + pose.dx * this.size, b.y + pose.dy * this.size);
        ctx.rotate(pose.turn);
        ctx.translate(-b.x, -b.y);
      }
      this.decorate(b, 0, 0, () => this.stage?.drawUnder(ctx, i));
      this.drawBlock(b);
      // Eyes make room for the key label, like the shapes do.
      const [ex, ey] = this.keysOn ? [0.1, 0.17] : [0, -0.04];
      this.decorate(b, ex, ey, () => this.stage?.drawFace(ctx, i, b, this.size));
      this.decorate(b, 0, -0.55, () => this.stage?.drawTop(ctx, i));
      ctx.restore();
    });
    this.stage?.drawOver(ctx, this.blocks, this.size, this.host.clientWidth, this.host.clientHeight);
    for (const p of this.bits) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (1 - p.age / p.life) * 2);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin + p.age * 0.006);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
      ctx.restore();
    }
  }

  private decorate(b: Block, x: number, y: number, draw: () => void) {
    if (!this.stage) return;
    const s = this.size * b.scale;
    this.ctx.save();
    this.ctx.translate(b.x + x * s, b.y + y * s);
    this.ctx.scale(s, s);
    draw();
    this.ctx.restore();
  }

  private drawBlock(b: Block) {
    const { ctx } = this;
    const index = this.blocks.indexOf(b);
    const own = PALETTE[index % PALETTE.length]!;
    const s = this.size * b.scale * (this.colorful ? 1 + 0.1 * b.glow : 1);
    const depth = s * 0.11;
    const radius = s * 0.13;
    const x = b.x - s / 2;
    const base = b.y - s / 2;
    const y = base - depth / 2 + depth * 0.7 * b.press;

    let top = mix(TOP, LIT_TOP, b.glow);
    let side = mix(SIDE, LIT_SIDE, b.glow);
    let halo = `rgb(140 195 255 / ${0.42 * b.glow})`;
    if (this.colorful) {
      top = mix(mix(own, INK, 0.1), mix(own, WHITE, 0.78), b.glow);
      side = mix(mix(own, INK, 0.56), own, b.glow);
      halo = `rgb(${own.join(' ')} / ${0.9 * b.glow})`;
      if (b.mark === 'wrong') {
        top = mix(top, INK, b.markLevel);
        side = mix(side, [0, 0, 0], b.markLevel);
      }
    } else if (b.mark === 'wrong') {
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
      ctx.shadowColor = halo;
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

    if (this.colorful && b.mark !== 'wrong') {
      ctx.fillStyle = css(mix(mix(own, INK, 0.52), mix(own, INK, 0.12), b.glow));
      // Keyboard labels sit top left, so the shape moves out of their way.
      const off = this.keysOn ? s * 0.16 : 0;
      this.drawShape(index, b.x + off, y + s / 2 + off, this.keysOn ? s * 0.2 : s * 0.23);
    }

    const key = this.keysOn && this.keys[index];
    if (key) {
      const k = s * 0.36;
      const kx = x + s * 0.07;
      const ky = y + s * 0.07;
      ctx.fillStyle = 'rgb(14 15 22 / 0.88)';
      shape(kx, ky, k, k, k * 0.22);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = `700 ${k * 0.72}px 'Archivo Variable', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(key, kx + k / 2, ky + k * 0.76);
    }

    if (b.markLevel > 0.02 && b.mark === 'expected') {
      const o = s * 0.09;
      ctx.strokeStyle = `rgb(238 242 248 / ${b.markLevel})`;
      ctx.lineWidth = Math.max(2, s * 0.03);
      shape(x - o, y - o, s + o * 2, s + o * 2 + depth, radius + o);
      ctx.stroke();
    }
    if (b.markLevel > 0.02 && b.mark === 'wrong') {
      const c = s * 0.14;
      ctx.strokeStyle = this.colorful ? `rgb(255 255 255 / ${b.markLevel})` : `rgb(56 14 14 / ${b.markLevel})`;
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

  /** Twelve distinct shapes, one per block. */
  private drawShape(index: number, x: number, y: number, r: number) {
    const { ctx } = this;
    /** Regular polygon, or a star when inner is below 1. */
    const poly = (points: number, inner = 1, turn = 0) => {
      const steps = inner < 1 ? points * 2 : points;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2 - Math.PI / 2 + turn;
        const d = inner < 1 && i % 2 ? r * inner : r;
        ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
      }
      ctx.closePath();
    };
    ctx.beginPath();
    switch (index % 12) {
      case 0: ctx.arc(x, y, r * 0.9, 0, 7); break;
      case 1: poly(3); break;
      case 2: poly(5, 0.45); break;
      case 3: poly(4); break;
      case 4: ctx.rect(x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6); break;
      case 5:
        ctx.moveTo(x, y + r);
        ctx.bezierCurveTo(x - r * 2, y - r * 0.3, x - r * 0.7, y - r * 1.5, x, y - r * 0.4);
        ctx.bezierCurveTo(x + r * 0.7, y - r * 1.5, x + r * 2, y - r * 0.3, x, y + r);
        break;
      case 6:
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.arc(x, y, r * 0.5, 0, Math.PI * 2, true);
        break;
      case 7:
        ctx.rect(x - r, y - r * 0.32, r * 2, r * 0.64);
        ctx.rect(x - r * 0.32, y - r, r * 0.64, r * 2);
        break;
      case 8: poly(6); break;
      case 9: ctx.arc(x, y + r * 0.45, r, Math.PI, 0); break;
      case 10: poly(4, 0.35); break;
      case 11: poly(3, 1, Math.PI); break;
    }
    ctx.fill();
  }
}
