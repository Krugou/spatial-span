/** Drawings for the gags: eyes, hats, the cat and the penguin. The two animals moved here from Krugou's Alchemy Sort. */
type G = CanvasRenderingContext2D;
export type Look = 'open' | 'shut' | 'wide' | 'sleepy' | 'dizzy';
export type Hat = 'santa' | 'tophat' | 'student' | 'flowers' | 'nightcap';

const TAU = Math.PI * 2;
const FUR = '#cf8a4e';
const DARK = '#a5642f';
const PALE = '#f0d3ac';
const INK = '#20150e';
export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

function blob(g: G, color: string, x: number, y: number, rx: number, ry: number, turn = 0) {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, rx, ry, turn, 0, TAU);
  g.fill();
}

function line(g: G, color: string, width: number, ...p: number[]) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(p[0]!, p[1]!);
  if (p.length === 8) g.bezierCurveTo(p[2]!, p[3]!, p[4]!, p[5]!, p[6]!, p[7]!);
  else if (p.length === 6) g.quadraticCurveTo(p[2]!, p[3]!, p[4]!, p[5]!);
  else g.lineTo(p[2]!, p[3]!);
  g.stroke();
}

/** Two eyes around the origin, for a block one unit wide. `lx` and `ly` say where they look, from -1 to 1. */
export function drawEyes(g: G, look: Look, lx: number, ly: number, now: number) {
  g.lineCap = 'round';
  for (const side of [-1, 1]) {
    const x = side * 0.17;
    if (look === 'shut') {
      line(g, '#0c0e13', 0.035, x - 0.09, 0, x, 0.07, x + 0.09, 0);
      continue;
    }
    const r = look === 'wide' ? 0.15 : 0.125;
    blob(g, '#0c0e13', x, 0, r + 0.02, r * 1.15 + 0.02);
    blob(g, '#f6f8fc', x, 0, r, r * 1.15);
    if (look === 'dizzy') {
      g.strokeStyle = '#0c0e13';
      g.lineWidth = 0.022;
      g.beginPath();
      for (let k = 0; k <= 40; k++) {
        const a = (k / 40) * TAU * 2.2 + now * 7 * side;
        const d = (k / 40) * r * 0.85;
        g.lineTo(x + Math.cos(a) * d, Math.sin(a) * d);
      }
      g.stroke();
      continue;
    }
    const p = look === 'wide' ? 0.04 : 0.062;
    blob(g, '#0c0e13', x + lx * 0.055, ly * 0.065, p, p);
    if (look === 'sleepy') {
      g.fillStyle = '#5a6479';
      g.beginPath();
      g.ellipse(x, 0, r + 0.02, r * 1.15 + 0.02, 0, Math.PI, TAU);
      g.fill();
    }
  }
}

/** Sits on the origin, which is the top edge of a block one unit wide. */
export function drawHat(g: G, hat: Hat) {
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const path = (color: string, draw: () => void) => {
    g.fillStyle = color;
    g.beginPath();
    draw();
    g.fill();
  };
  if (hat === 'santa' || hat === 'nightcap') {
    path(hat === 'santa' ? '#d23b36' : '#5b78c4', () => {
      g.moveTo(-0.22, 0);
      g.bezierCurveTo(-0.18, -0.3, 0, -0.42, 0.16, -0.36);
      g.quadraticCurveTo(0.32, -0.3, 0.36, -0.1);
      g.quadraticCurveTo(0.27, -0.2, 0.18, -0.2);
      g.quadraticCurveTo(0.22, -0.1, 0.22, 0);
    });
    g.fillStyle = '#f4f4ee';
    g.beginPath();
    g.roundRect(-0.27, -0.06, 0.54, 0.12, 0.06);
    g.fill();
    blob(g, '#f4f4ee', 0.37, -0.07, 0.065, 0.065);
  } else if (hat === 'tophat') {
    path('#15171d', () => g.roundRect(-0.19, -0.42, 0.38, 0.42, 0.03));
    path('#15171d', () => g.roundRect(-0.32, -0.04, 0.64, 0.08, 0.04));
    path('#e8ecf3', () => g.rect(-0.19, -0.14, 0.38, 0.05));
    path('#2f5fb3', () => g.rect(-0.19, -0.125, 0.38, 0.02));
  } else if (hat === 'student') {
    path('#f4f4ee', () => g.ellipse(0, -0.17, 0.32, 0.15, 0, 0, TAU));
    path('#15171d', () => g.roundRect(-0.24, -0.13, 0.48, 0.12, 0.03));
    path('#15171d', () => g.ellipse(0.06, 0, 0.24, 0.05, 0, 0, TAU));
    blob(g, '#d8a657', 0, -0.07, 0.035, 0.035);
  } else {
    for (let k = 0; k < 7; k++) {
      const x = -0.3 + k * 0.1;
      const y = -0.03 - Math.sin((k / 6) * Math.PI) * 0.09;
      blob(g, '#4f9a55', x, y + 0.03, 0.07, 0.035, 0.5);
      for (let a = 0; a < 5; a++) {
        blob(g, k % 2 ? '#f4f4ee' : '#7aa7e8', x + Math.cos(a * 1.26) * 0.035, y + Math.sin(a * 1.26) * 0.035, 0.026, 0.026);
      }
      blob(g, '#f0c74a', x, y, 0.02, 0.02);
    }
  }
}

/** Two short legs below a block one unit wide. */
export function drawLegs(g: G, stride: number) {
  g.lineCap = 'round';
  for (const side of [-1, 1]) {
    const lift = Math.max(0, stride * side) * 0.09;
    line(g, '#8b95aa', 0.06, side * 0.2, 0.5, side * 0.2, 0.74 - lift);
    blob(g, '#d98030', side * 0.2 + 0.04, 0.75 - lift, 0.11, 0.05);
  }
}

function catHead(g: G, x: number, y: number, shut: boolean, turn = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  for (const side of [-1, 1]) {
    for (const [color, ...p] of [[FUR, 0.5, -0.12, 0.46, -0.74, 0.08, -0.4], ['#e8a890', 0.42, -0.3, 0.41, -0.58, 0.22, -0.4]] as const) {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(side * p[0], p[1]);
      g.lineTo(side * p[2], p[3]);
      g.lineTo(side * p[4], p[5]);
      g.fill();
    }
  }
  blob(g, FUR, 0, 0, 0.56, 0.47);
  blob(g, PALE, 0, 0.2, 0.27, 0.19);
  for (const dx of [-0.13, 0, 0.13]) line(g, DARK, 0.06, dx, -0.42, dx * 0.9, -0.27);
  for (const side of [-1, 1]) {
    if (shut) line(g, INK, 0.045, side * 0.32, -0.02, side * 0.22, 0.06, side * 0.12, -0.02);
    else {
      blob(g, '#dfe58a', side * 0.23, -0.03, 0.115, 0.08);
      blob(g, INK, side * 0.23, -0.03, 0.035, 0.075);
    }
    line(g, 'rgba(255,246,228,.6)', 0.025, side * 0.24, 0.17, side * 0.72, 0.1);
    line(g, 'rgba(255,246,228,.6)', 0.025, side * 0.24, 0.22, side * 0.7, 0.26);
    line(g, INK, 0.035, 0, 0.2, side * 0.05, 0.28, side * 0.13, 0.25);
  }
  blob(g, '#c9705f', 0, 0.15, 0.06, 0.045);
  g.restore();
}

export function drawCatAsleep(g: G, t: number) {
  g.lineCap = 'round';
  const breath = Math.sin(t * 1.7) * 0.03;
  blob(g, 'rgba(0,0,0,.35)', 0, 0, 1.5, 0.1);
  blob(g, FUR, 0.1, -0.68 - breath / 2, 1.38, 0.7 + breath);
  for (const x of [-0.05, 0.35, 0.75]) {
    line(g, DARK, 0.1, x, -1.32 + Math.abs(x - 0.1) * 0.12 - breath, x + 0.14, -1.1, x + 0.08, -0.85);
  }
  line(g, DARK, 0.33, 1.3, -0.5, 1.3, -0.1, 0.5, -0.17, -0.25, -0.18);
  catHead(g, -0.85, -0.56, true, -0.12);
  g.textAlign = 'center';
  g.fillStyle = 'rgba(255,240,205,.9)';
  for (let k = 0; k < 3; k++) {
    const u = (t * 0.28 + k / 3) % 1;
    g.save();
    g.globalAlpha = Math.sin(u * Math.PI);
    g.translate(-0.7 + u * 0.9 + Math.sin(u * 6) * 0.12, -1.35 - u * 1.5);
    g.scale(0.04 + u * 0.03, 0.04 + u * 0.03);
    g.font = "600 15px 'Archivo Variable', system-ui, sans-serif";
    g.fillText('z', 0, 0);
    g.restore();
  }
}

/** On all fours. A `bow` puts the front end down and the back end up; `gait` swings the legs. */
export function drawCatStanding(g: G, t: number, bow: number, gait: number, left: boolean) {
  g.save();
  g.lineCap = 'round';
  g.scale(left ? -1 : 1, 1);
  blob(g, 'rgba(0,0,0,.35)', 0, 0, 1.5, 0.1);
  const front = -1.25 + bow * 0.7;
  const rear = -1.25 - bow * 0.12;
  line(g, DARK, 0.24, -1.05, rear, -1.7, rear - 0.1, -1.55, -2.1, -1.8 + Math.sin(t * 3) * 0.12, -2.5);
  line(g, DARK, 0.28, -0.85, rear, -0.85 + gait, -0.14);
  line(g, DARK, 0.28, 0.75, front, 0.75 - gait + bow * 0.8, -0.14);
  line(g, FUR, 0.95, -0.7, rear, 0, (front + rear) / 2 + bow * 0.2, 0.7, front);
  for (const [x, y, foot] of [[-0.7, rear, -0.7 - gait], [0.9, front, 0.9 + gait + bow * 0.9]] as const) {
    line(g, FUR, 0.3, x, y, foot, -0.15);
    blob(g, PALE, foot + 0.06, -0.12, 0.2, 0.12);
  }
  for (const x of [-0.6, -0.2, 0.2]) {
    const y = rear + (front - rear) * ((x + 0.7) / 1.4);
    line(g, DARK, 0.09, x, y - 0.42, x + 0.06, y - 0.05);
  }
  catHead(g, 1.3, front - 0.55, bow > 0.3);
  g.restore();
}

/** On its belly, facing right. */
export function drawPenguin(g: G, now: number) {
  g.lineCap = 'round';
  const flap = Math.sin(now * 16) * 0.2;
  blob(g, 'rgba(0,0,0,.3)', 0, 0, 1.1, 0.07);
  blob(g, '#ee9b3a', -1.12, -0.32, 0.26, 0.1, 0.5);
  blob(g, '#ee9b3a', -1.1, -0.58, 0.26, 0.1, -0.4);
  blob(g, '#0d1218', -0.1, -0.52, 1.07, 0.55, -0.06);
  blob(g, '#0d1218', 0.86, -0.82, 0.47, 0.47);
  blob(g, '#2d3a4a', -0.1, -0.52, 1.02, 0.5, -0.06);
  blob(g, '#2d3a4a', 0.86, -0.82, 0.42, 0.42);
  blob(g, '#f2f5f0', -0.02, -0.27, 0.9, 0.24, -0.06);
  blob(g, '#f2f5f0', 0.98, -0.74, 0.25, 0.23);
  g.fillStyle = '#ee9b3a';
  g.beginPath();
  g.moveTo(1.2, -0.86);
  g.lineTo(1.56, -0.72);
  g.lineTo(1.2, -0.62);
  g.fill();
  blob(g, '#16202a', 1.02, -0.86, 0.055, 0.055);
  line(g, '#46586c', 0.2, 0.25, -0.72, -0.2, -1.05 - flap, -0.55, -1.12 - flap);
  for (let k = 0; k < 6; k++) {
    const u = (now * 2.4 + k / 6) % 1;
    const r = 0.08 * (1 - u);
    blob(g, 'rgba(236,247,252,.75)', -1.2 - u * 1.5, -0.1 - Math.sin(u * Math.PI) * (0.25 + (k % 3) * 0.18), r, r);
  }
}
