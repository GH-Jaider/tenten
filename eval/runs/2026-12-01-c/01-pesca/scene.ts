/**
 * Fishing at night: Clawd in a small boat casts, waits while the float bobs,
 * something tugs, he yanks the line out and casts again.
 *
 * cast.json (data): boat, Clawd, float and all their timing.
 * This file (code): the background, and one computed part, "tackle" — the
 * rod and the line, redrawn every frame between the hand and the float.
 */
import { hash2, locate, noise2, orbit, scene, smoothstep, TERMINAL, twinkle, type Cast, type Part } from "#tenten";
import base from "./cast.json" with { type: "json" };

const W = 160;
const H = 100;
const LOOP = 8;
const FPS = 12.5;
const N = LOOP * FPS;
const WATER = 66;

const cast = base as unknown as Cast;
const where = locate(cast, LOOP);

// ── rod angle in degrees from vertical; positive leans forward (left) ──
const ease = (a: number, b: number, t: number) => smoothstep(a, b, t);
function rodAngle(t: number): number {
  if (t < 0.64) return 30 - 70 * ease(0, 0.64, t); // wind up
  if (t < 0.72) return -40;
  if (t < 0.96) return -40 + 95 * ((t - 0.72) / 0.24) ** 2; // whip
  if (t < 1.6) return 55 - 25 * ease(0.96, 1.6, t); // settle
  if (t < 5.6) return 30 + (t > 3.52 && t < 3.84 ? 3 : 0); // wait (a nibble)
  if (t < 5.76) return 30 + 25 * ease(5.6, 5.76, t); // tug
  if (t < 6.8) return 55 + 5 * Math.sin((2 * Math.PI * (t - 5.76)) / 0.32);
  if (t < 7.04) return 55 - 70 * ease(6.8, 7.04, t); // yank
  if (t < 7.6) return -15 + 45 * ease(7.04, 7.6, t);
  return 30;
}
/** How much the line hangs, in pixels. */
function sag(t: number): number {
  if (t < 0.72) return 0;
  if (t < 1.44) return 3;
  if (t < 5.6) return 9 * ease(1.44, 2.1, t) + Math.sin((2 * Math.PI * t) / 2);
  return 0;
}
const SUNK: Record<string, number> = { air: 0, wet: 0, dip: 1, under: 2 };

function tackleFrame(t: number): string[] {
  const g: string[][] = Array.from({ length: H }, () => Array<string>(W).fill("."));
  const put = (x: number, y: number, c: string) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && x < W && y >= 0 && y < H) g[y][x] = c;
  };
  const hand = where("arm-left.hand", t);
  const a = (rodAngle(t) * Math.PI) / 180;
  const dx = -Math.sin(a);
  const dy = -Math.cos(a);
  const tip = { x: hand.x + dx * 32, y: hand.y + dy * 32 };
  // the line: tip → float, hanging when slack, cut at the waterline
  const f = where("float.top", t);
  const end = f.hidden ? { x: f.x, y: WATER + 3 } : { x: f.x, y: f.y + (SUNK[f.frame ?? "air"] ?? 0) };
  const s = sag(t);
  const cx = (tip.x + end.x) / 2;
  const cy = (tip.y + end.y) / 2 + s * 2;
  for (let i = 0; i <= 120; i++) {
    const u = i / 120;
    const x = (1 - u) * (1 - u) * tip.x + 2 * u * (1 - u) * cx + u * u * end.x;
    const y = (1 - u) * (1 - u) * tip.y + 2 * u * (1 - u) * cy + u * u * end.y;
    if (y < WATER || f.frame === "air") put(x, y, "S");
  }
  // the rod, two pixels thick, from a little below the hand
  for (let i = -8; i <= 64; i++) {
    const x = hand.x + (dx * i) / 2;
    const y = hand.y + (dy * i) / 2;
    put(x, y, "P");
    put(x + 1, y, "P");
  }
  return g.map((r) => r.join(""));
}

const tackle: Part = { name: "tackle", at: [0, 0], frames: {}, keys: [] };
for (let i = 0; i < N; i++) {
  tackle.frames[`f${i}`] = tackleFrame(i / FPS);
  tackle.keys!.push({ t: i / FPS, frame: `f${i}` });
}
const full: Cast = { palette: cast.palette, parts: [...cast.parts, tackle] };

// ── rings: wherever the float goes under or comes out, read from the cast ──
const RINGS: { t: number; x: number }[] = [];
for (let i = 0; i < N; i++) {
  const now = where("float", i / FPS);
  const before = where("float", ((i + N - 1) % N) / FPS).frame;
  const fr = now.frame;
  if ((fr === "under" && before !== "under") || (fr === "air" && before !== "air")) RINGS.push({ t: i / FPS, x: now.x + 2 });
}
function rings(x: number, y: number, t: number): number {
  let v = 0;
  for (const e of RINGS) {
    const age = (((t - e.t) % LOOP) + LOOP) % LOOP;
    if (age > 1.2) continue;
    const d = Math.hypot(x - e.x, (y - WATER - 1.5) / 0.4);
    if (Math.abs(d - (2 + 13 * age)) < 1.3) v = Math.max(v, 0.95 * (1 - age / 1.2));
  }
  return v;
}

// ── background ──
const MOON = { x: 30, y: 18, r: 16 };
const ground = (x: number) => 50 + 6 * noise2(x / 22, 0, 9) - 9 * smoothstep(118, 160, x);
const PINES: [number, number, number][] = [];
for (let x = 2; x < W; x += 6) {
  const xc = x + hash2(x, 1, 7) * 4;
  PINES.push([xc, ground(xc) - 6 - hash2(x, 2, 7) * 15, 0.38]);
}
function inTrees(x: number, y: number): boolean {
  if (y > ground(x)) return true;
  for (const [xc, tip, spread] of PINES) {
    const d = y - tip;
    if (d < 0) continue;
    const tier = 0.5 + 0.5 * ((d % 5) / 5);
    if (Math.abs(x - xc) < d * spread * tier + 0.6) return true;
  }
  return false;
}
function sky(x: number, y: number, u: number): number {
  const md = Math.hypot(x - MOON.x, y - MOON.y);
  const rag = (hash2(Math.floor(y / 1.5), 0, 11) - 0.5) * 3;
  if (md < MOON.r + rag * 0.4) return 1;
  const [ox, oy] = orbit(u, 0.35);
  let v = 0.36 + 0.14 * noise2(x / 20 + ox, y / 7 + oy, 1);
  v += 0.22 * smoothstep(60, 12, md);
  const cloud = smoothstep(0.55, 0.8, noise2(x / 24 + ox * 2, y / 2.4 + oy, 2));
  v += 0.4 * cloud * smoothstep(22, 2, y);
  v += 0.07 * (twinkle(x, y, u, 21) - 0.5);
  return v;
}
const blob = (x: number, y: number, cx: number, cy: number, rx: number, ry: number): number =>
  smoothstep(1.15, 0.35, Math.hypot((x - cx) / rx, (y - cy) / ry));
function water(x: number, y: number, t: number): number {
  const u = t / LOOP;
  const mask = Math.max(0.3, blob(x, y, MOON.x, 76, 38, 9), blob(x, y, 125, 90, 55, 8), blob(x, y, 60, 96, 60, 5));
  const [ox, oy] = orbit(u, 0.9);
  const streak = noise2(x / 7 + ox, y / 1.6 + oy, 5);
  const glint = 0.62 * streak + 0.38 * twinkle(x, y, u, 31);
  return Math.max(0.7 * mask * smoothstep(0.36, 0.66, glint), rings(x, y, t));
}
function tone(x: number, y: number, t: number): number {
  if (y >= WATER) return water(x, y, t);
  if (!inTrees(x, y)) return sky(x, y, t / LOOP);
  return 0;
}

export default scene({ width: W, height: H, loop: LOOP, fps: FPS, tone, dots: { ...TERMINAL, grain: 0.18 }, cast: full });
