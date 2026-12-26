/** The blocks have lives of their own between rounds. Nothing here runs while a sequence plays or is being recalled. */
import type { Board, Spot, Stage } from './board.ts';
import {
  clamp01, drawCatAsleep, drawCatStanding, drawEyes, drawHat, drawLegs, drawPenguin, type Hat, type Look,
} from './cast.ts';
import { t } from './i18n.ts';
import { dateFrom, hatFor } from './season.ts';

/** Seconds without a press before the eyes open, and without any input before the others dare to. */
const EYES = 8;
const SNEAK = 20;
const LONELY = 45;
const HICCUP_POKES = 6;
const FIDDLES = 6;
const PENGUIN_CHANCE = 1 / 12;
const DIZZY = 3.6;
/** How much of the way to its block the cat walks in a second. */
const CAT_PACE = 0.22;
const HICS = 5;
const HIC_GAP = 0.75;

type CatPhase = 'away' | 'in' | 'sleep' | 'stretch' | 'out';

export class Gags implements Stage {
  onHiccup: () => void = () => {};
  private board: Board;
  private calm = matchMedia('(prefers-reduced-motion: reduce)');
  private on = false;
  private now = 0;
  private pressed = performance.now();
  private moved = performance.now();
  private pointer = { x: 0, y: 0, at: -Infinity };
  /** Seconds the eyes have been open; -1 while they are shut. */
  private eyes = -1;
  private pokes = { index: -1, n: 0 };
  private hiccup = { index: -1, t: 0, count: 0 };
  private fiddles: number[] = [];
  private dizzyLeft = 0;
  private sneak = { index: -1, dx: 0, dy: 0, k: 0, caught: -1 };
  private cat = { phase: 'away' as CatPhase, x: 0, t: 0, index: 0 };
  private penguin = -1;
  private hat: Hat | null = null;
  /** Set by the tour, which plays gags on request and ignores the clock. */
  private touring = false;

  constructor(board: Board) {
    this.board = board;
    board.stage = this;
    board.onPoke = (index) => this.poke(index);
    const press = () => {
      this.pressed = this.moved = performance.now();
    };
    addEventListener('pointerdown', press, true);
    addEventListener('keydown', press, true);
    addEventListener('pointermove', (e) => {
      const box = board.box();
      this.moved = performance.now();
      this.pointer = { x: e.clientX - box.left, y: e.clientY - box.top, at: this.moved };
      if (this.eyes >= 0) board.wake();
    });
    setInterval(() => this.check(), 1000);
  }

  /** Called whenever the phase changes. Turning it off clears the stage at once. */
  allow(on: boolean) {
    if (on === this.on) return;
    this.on = on;
    this.pressed = this.moved = performance.now();
    this.clear();
    if (on) this.dress();
    this.board.wake();
  }

  /** After a correct round, now and then. */
  celebrate() {
    if (!this.calm.matches && Math.random() < PENGUIN_CHANCE) this.play('penguin');
  }

  /** A setting was changed. Enough of them in a short while makes the blocks dizzy. */
  fiddle() {
    const now = performance.now();
    this.fiddles = [...this.fiddles.filter((at) => now - at < 5000), now];
    if (this.fiddles.length >= FIDDLES && !this.calm.matches) {
      this.fiddles = [];
      this.play('dizzy');
    }
  }

  /** The blocks were laid out again, so nobody is where they were. */
  scatter() {
    this.sneak.index = this.hiccup.index = -1;
    this.cat.phase = 'away';
  }

  tour(on: boolean) {
    this.touring = on;
    this.clear();
    if (!on) this.dress();
  }

  play(gag: 'eyes' | 'hiccup' | 'dizzy' | 'sneak' | 'cat' | 'leave' | 'penguin' | Hat) {
    if (!this.on) return;
    switch (gag) {
      case 'eyes': this.eyes = 0; break;
      case 'hiccup': this.startHiccup(this.pokes.index >= 0 ? this.pokes.index : 4); break;
      case 'dizzy': this.dizzyLeft = DIZZY; break;
      case 'sneak': this.startSneak(); break;
      case 'cat': this.cat = { phase: 'in', x: -1, t: 0, index: this.board.lowest() }; break;
      case 'leave': this.disturb(); break;
      case 'penguin': this.penguin = 0; break;
      default: this.hat = gag;
    }
    this.board.wake();
  }

  private clear() {
    this.eyes = this.penguin = -1;
    this.pokes = { index: -1, n: 0 };
    this.hiccup = { index: -1, t: 0, count: 0 };
    this.dizzyLeft = 0;
    this.sneak = { index: -1, dx: 0, dy: 0, k: 0, caught: -1 };
    this.cat = { phase: 'away', x: 0, t: 0, index: 0 };
    this.hat = null;
  }

  private dress() {
    this.hat = hatFor(dateFrom(location.search, new Date()));
  }

  /** Runs once a second, so the page can stay idle until something is due. */
  private check() {
    if (!this.on || this.touring || document.hidden || document.querySelector('dialog[open]')) return;
    const now = performance.now();
    const still = (now - this.moved) / 1000;
    if (this.eyes < 0 && (now - this.pressed) / 1000 > EYES) this.play('eyes');
    if (this.calm.matches) return;
    if (still > SNEAK && this.sneak.index < 0) this.startSneak();
    if (still > LONELY && this.cat.phase === 'away') this.play('cat');
    if (still < 1.5) this.disturb();
  }

  /** The player is back: the wanderer is caught in the act and the cat has to go. */
  private disturb() {
    if (this.sneak.index >= 0 && this.sneak.caught < 0) this.sneak.caught = 0;
    if (this.cat.phase === 'sleep') Object.assign(this.cat, { phase: 'stretch', t: 0 });
    else if (this.cat.phase === 'in') this.cat.phase = 'out';
    this.board.wake();
  }

  private poke(index: number) {
    if (!this.on) return;
    this.pokes = { index, n: this.pokes.index === index ? this.pokes.n + 1 : 1 };
    if (this.pokes.n >= HICCUP_POKES && this.hiccup.index < 0 && !this.calm.matches) {
      this.pokes.n = 0;
      this.startHiccup(index);
    }
  }

  private startHiccup(index: number) {
    this.hiccup = { index, t: 0, count: 0 };
    this.board.wake();
  }

  private startSneak() {
    const step = this.board.freeStep();
    if (step) this.sneak = { ...step, k: 0, caught: -1 };
    this.board.wake();
  }

  // ---------- Stage: called by the board while it animates ----------

  step(ms: number): boolean {
    if (!this.on) return false;
    const dt = Math.min(0.1, ms / 1000);
    this.now += dt;
    if (this.eyes >= 0) this.eyes += dt;
    this.dizzyLeft = Math.max(0, this.dizzyLeft - dt);

    const h = this.hiccup;
    if (h.index >= 0) {
      h.t += dt;
      if (h.t >= h.count * HIC_GAP && h.count < HICS) {
        h.count++;
        this.onHiccup();
      }
      if (h.t > HICS * HIC_GAP + 0.6) h.index = -1;
    }

    const s = this.sneak;
    if (s.index >= 0) {
      if (s.caught < 0) {
        // Three careful steps, then a look around.
        if ((this.now * 0.5) % 1 < 0.65) s.k = Math.min(1, s.k + dt * 0.28);
      } else {
        s.caught += dt;
        if (s.caught > 0.9) s.k -= dt * 2;
        if (s.k <= 0) s.index = -1;
      }
    }

    const c = this.cat;
    c.t += dt;
    if (c.phase === 'in') {
      c.x = Math.min(0, c.x + dt * CAT_PACE);
      if (c.x === 0) Object.assign(c, { phase: 'sleep', t: 0 });
    } else if (c.phase === 'stretch' && c.t > 1.2) c.phase = 'out';
    else if (c.phase === 'out') {
      c.x -= dt * CAT_PACE * 2.4;
      if (c.x < -1.1) c.phase = 'away';
    }

    if (this.penguin >= 0) {
      this.penguin += dt / 3.2;
      if (this.penguin > 1) this.penguin = -1;
    }
    return this.eyes >= 0 || this.dizzyLeft > 0 || h.index >= 0 || s.index >= 0 || c.phase !== 'away' || this.penguin >= 0;
  }

  pose(i: number) {
    if (!this.on) return null;
    let [dx, dy, turn] = [0, 0, 0];
    if (this.dizzyLeft) {
      const k = Math.min(1, this.dizzyLeft, (DIZZY - this.dizzyLeft) * 4);
      turn = Math.sin(this.now * 7 + i * 1.7) * 0.2 * k;
      dx = Math.cos(this.now * 7 + i * 1.7) * 0.05 * k;
    }
    if (this.hiccup.index === i) {
      const u = (this.hiccup.t % HIC_GAP) / 0.32;
      if (u < 1 && this.hiccup.t < HICS * HIC_GAP) dy -= Math.sin(u * Math.PI) * 0.2;
    }
    if (this.sneak.index === i) {
      dx += this.sneak.dx * this.sneak.k;
      dy += this.sneak.dy * this.sneak.k - 0.12;
      turn += this.walking() ? Math.sin(this.now * 11) * 0.05 : 0;
    }
    return dx || dy || turn ? { dx, dy, turn } : null;
  }

  private walking() {
    const s = this.sneak;
    return s.caught > 0.9 || (s.caught < 0 && s.k < 1 && (this.now * 0.5) % 1 < 0.65);
  }

  drawUnder(g: CanvasRenderingContext2D, i: number) {
    if (this.on && this.sneak.index === i) drawLegs(g, this.walking() ? Math.sin(this.now * (this.sneak.caught < 0 ? 11 : 24)) : 0);
  }

  drawFace(g: CanvasRenderingContext2D, i: number, spot: Spot, size: number) {
    if (!this.on) return;
    const special = this.dizzyLeft > 0 || this.hiccup.index === i || this.sneak.index === i;
    // They open one after another.
    if (!special && this.eyes < i * 0.18) return;
    const blink = (this.now + i * 1.37) % (3.1 + (i % 4) * 0.7) < 0.13;
    let look: Look = this.hat === 'nightcap' ? 'sleepy' : 'open';
    if (this.dizzyLeft) look = 'dizzy';
    else if (this.hiccup.index === i || (this.sneak.index === i && this.sneak.caught >= 0)) look = 'wide';
    else if (blink) look = 'shut';

    let [lx, ly] = [Math.sin(this.now * 0.7 + i * 2), Math.cos(this.now * 0.5 + i) * 0.4];
    if (performance.now() - this.pointer.at < 4000) [lx, ly] = [this.pointer.x - spot.x, this.pointer.y - spot.y];
    else if (this.sneak.index === i) lx = Math.sin(this.now * 5);
    const far = Math.max(size * 0.6, Math.hypot(lx, ly));
    if (Math.abs(lx) + Math.abs(ly) > 2) [lx, ly] = [lx / far, ly / far];
    drawEyes(g, look, lx, ly, this.now);
  }

  /** Whether this block has the hat on. */
  drawTop(g: CanvasRenderingContext2D, i: number) {
    if (!this.on || !this.hat || i !== this.board.hatBlock()) return;
    g.save();
    g.translate(0.24, 0.02);
    g.rotate(0.22);
    drawHat(g, this.hat);
    g.restore();
  }

  drawOver(g: CanvasRenderingContext2D, spots: readonly Spot[], size: number, width: number, height: number) {
    if (!this.on) return;
    const h = this.hiccup;
    if (h.index >= 0 && (h.t % HIC_GAP) < 0.45 && h.t < HICS * HIC_GAP) {
      const spot = spots[h.index]!;
      g.save();
      g.font = `700 ${size * 0.24}px 'Archivo Variable', system-ui, sans-serif`;
      g.textAlign = 'center';
      g.lineWidth = size * 0.05;
      g.lineJoin = 'round';
      g.strokeStyle = '#0c0e13';
      g.fillStyle = '#fff';
      const x = Math.max(size * 0.4, Math.min(width - size * 0.4, spot.x + size * 0.3));
      const y = Math.max(size * 0.25, spot.y - size * (0.62 + (h.t % HIC_GAP) * 0.2));
      g.strokeText(t('hic'), x, y);
      g.fillText(t('hic'), x, y);
      g.restore();
    }
    const c = this.cat;
    const bed = spots[c.index];
    if (c.phase !== 'away' && bed) {
      g.save();
      g.translate(bed.x + c.x * (bed.x + size), bed.y + size * 0.36);
      g.scale(size * 0.31, size * 0.31);
      if (c.phase === 'sleep') drawCatAsleep(g, this.now);
      else {
        const bow = c.phase === 'stretch' ? Math.sin(clamp01(c.t / 1.2) * Math.PI) : 0;
        drawCatStanding(g, this.now, bow, bow ? 0 : Math.sin(this.now * (c.phase === 'out' ? 16 : 8)) * 0.3, c.phase === 'out');
      }
      g.restore();
    }
    if (this.penguin >= 0) {
      const s = size * 0.36;
      g.save();
      g.translate(-s * 2.5 + this.penguin * (width + s * 5), height - 6);
      g.scale(s, s);
      drawPenguin(g, this.now);
      g.restore();
    }
  }
}
