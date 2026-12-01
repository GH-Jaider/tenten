/**
 * Fishing at night: Clawd in a small boat casts, waits, the float bobs,
 * something tugs, he yanks, the fish gets away.
 *
 * cast.json (data): boat, Clawd, the float, the fish and "tip", an invisible
 * point whose keys are the path of the rod's tip.
 * Here (code): the rod (hand → tip) and the line (tip → float), computed per
 * frame from where those parts are, and the background.
 */
import { hash2, locate, noise2, orbit, scene, smoothstep, twinkle, type Cast, type Part } from "#tenten";
import base from "./cast.json" with { type: "json" };

const W = 160;
const H = 112;
const LOOP = 8;
const FPS = 12.5;
const WATER = 80;

const data = base as unknown as Cast;
const where = locate(data, LOOP);

// ── rod and line: one canvas-sized drawing per frame ──
/** [second, how much the line hangs slack, in px] */
const SAG: [number, number][] = [
  [0, 0], [1.24, 0], [1.5, 5], [1.8, 7], [2.6, 12], [4.95, 12], [5.05, 0], [8, 0],
];
function sag(t: number): number {
  for (let i = 1; i < SAG.length; i++) {
    if (t <= SAG[i][0]) {
      const [t0, v0] = SAG[i - 1];
      const [t1, v1] = SAG[i];
      return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
    }
  }
  return 0;
}

function tackleFrame(t: number): string[] {
  const g: string[][] = Array.from({ length: H }, () => Array<string>(W).fill("."));
  const put = (x: number, y: number, c: string) => {
    if (x >= 0 && x < W && y >= 0 && y < H) g[y][x] = c;
  };
  const seg = (x0: number, y0: number, x1: number, y1: number, c: string, thick: number) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / n);
      const y = Math.round(y0 + ((y1 - y0) * i) / n);
      for (let k = 0; k < thick; k++) put(x + k, y, c);
    }
  };
  const arm = where("arm-right", t);
  const tip = where("tip", t);
  const fl = where("float", t);
  const hx = arm.x + 1;
  const hy = arm.y + 3;
  const ex = fl.x + 2;
  const ey = fl.y + 3;
  // line: a hanging curve from the tip to the float
  const s = sag(t) + (sag(t) > 2 ? Math.sin((2 * Math.PI * t) / 2) : 0);
  const cx = (tip.x + ex) / 2 - s * 0.4;
  const cy = (tip.y + ey) / 2 + s;
  let px = tip.x;
  let py = tip.y;
  for (let i = 1; i <= 24; i++) {
    const u = i / 24;
    const x = Math.round((1 - u) * (1 - u) * tip.x + 2 * u * (1 - u) * cx + u * u * ex);
    const y = Math.round((1 - u) * (1 - u) * tip.y + 2 * u * (1 - u) * cy + u * u * ey);
    seg(px, py, x, y, "W", 1);
    px = x;
    py = y;
  }
  // rod: from a little below the hand to the tip
  const bx = Math.round(hx - (tip.x - hx) * 0.12);
  const by = Math.round(hy - (tip.y - hy) * 0.12);
  seg(bx, by, tip.x, tip.y, "P", 2);
  return g.map((r) => r.join(""));
}

const N = Math.round(LOOP * FPS);
const tackle: Part = { name: "tackle", at: [0, 0], frames: {}, keys: [] };
for (let i = 0; i < N; i++) {
  const t = i / FPS;
  tackle.frames[`f${i}`] = tackleFrame(t);
  tackle.keys!.push({ t: i === 0 ? 0 : t - 0.001, frame: `f${i}` });
}

const cut = data.parts.findIndex((p) => p.name === "float");
const cast: Cast = {
  palette: { ...data.palette, P: "#8f8fd8" },
  parts: [...data.parts.slice(0, cut), tackle, ...data.parts.slice(cut)],
};

// ── background ──
const GROUND: [number, number][] = [[0, 22], [30, 27], [70, 35], [112, 37], [140, 30], [160, 23]];
function ground(x: number): number {
  for (let i = 1; i < GROUND.length; i++) {
    const [x1, y1] = GROUND[i];
    if (x <= x1) {
      const [x0, y0] = GROUND[i - 1];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  }
  return GROUND[GROUND.length - 1][1];
}
const PINES: [number, number, number][] = [];
for (let x = 0; x < W; x += 6) {
  const xc = x + hash2(x, 1, 7) * 4;
  PINES.push([xc, ground(xc) - 6 - hash2(x, 2, 7) * 13, 0.32]);
}
function inTrees(x: number, y: number): boolean {
  if (y > ground(x) + 2 * noise2(x / 3, 0, 3)) return true;
  for (const [xc, tipY, spread] of PINES) {
    const d = y - tipY;
    if (d < 0) continue;
    const tier = 0.5 + 0.5 * ((d % 6) / 6);
    if (Math.abs(x - xc) < d * spread * tier + 0.6) return true;
  }
  return false;
}

function sky(x: number, y: number, u: number): number {
  const [ox, oy] = orbit(u, 0.35);
  let v = 0.44 + 0.2 * noise2(x / 22 + ox, y / 8 + oy, 1);
  v += 0.15 * smoothstep(70, 25, Math.hypot(x - 112, y - 6));
  v += 0.1 * (twinkle(x, y, u, 21) - 0.5);
  const rag = (hash2(Math.floor(y / 1.5), 0, 11) - 0.5) * 5;
  const moon = Math.hypot(x - 112 + rag * 0.3, y - 4) < 25 + rag * 0.4 && y < 24 - 0.3 * (x - 100) + rag + 14;
  return moon ? 1 : v;
}

const blob = (x: number, y: number, cx: number, cy: number, rx: number, ry: number): number =>
  smoothstep(1.15, 0.35, Math.hypot((x - cx) / rx, (y - cy) / ry));

/** Rings on the water: [second it starts, how long, part that makes it, strength] */
const RINGS = ([
  [1.8, 1.1, "float", 1],
  [4.5, 0.5, "float", 0.5],
  [4.76, 0.5, "float", 0.5],
  [5.0, 0.8, "float", 1],
  [5.5, 0.8, "float", 0.8],
  [6.0, 0.8, "float", 0.8],
  [6.55, 0.9, "float", 1],
  [7.25, 0.74, "fish", 1],
] as [number, number, string, number][]).map(([t0, dur, part, k]) => ({
  t0,
  dur,
  k,
  x: where(part, t0).x + 3,
}));

function rings(x: number, y: number, t: number): number {
  let v = 0;
  for (const r of RINGS) {
    const a = (t - r.t0) / r.dur;
    if (a < 0 || a >= 1) continue;
    const e = Math.hypot((x - r.x) / 2.6, y - (WATER + 2.5));
    const rr = 1 + 6 * a * r.k;
    if (Math.abs(e - rr) < 0.9) v = Math.max(v, 0.9 * (1 - a * a));
  }
  return v;
}

function water(x: number, y: number, t: number): number {
  const u = t / LOOP;
  const mask = Math.max(blob(x, y, 128, 90, 46, 8), blob(x, y, 26, 94, 40, 7), blob(x, y, 84, 106, 70, 6));
  const [ox, oy] = orbit(u, 0.9);
  const streak = noise2(x / 8 + ox, y / 1.6 + oy, 5);
  const glint = 0.62 * streak + 0.38 * twinkle(x, y, u, 31);
  return Math.max(0.66 * mask * smoothstep(0.36, 0.66, glint), rings(x, y, t));
}

function tone(x: number, y: number, t: number): number {
  const u = t / LOOP;
  if (y >= WATER) return water(x, y, t);
  if (!inTrees(x, y)) return sky(x, y, u);
  return hash2(Math.round(x), Math.round(y), 41) < 0.002 ? 0.45 * twinkle(x, y, u, 43, 2) : 0;
}

export default scene({ width: W, height: H, loop: LOOP, fps: FPS, tone, cast });
