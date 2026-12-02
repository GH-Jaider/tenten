/**
 * maru rows across the lake at night. The same night as scenes/lago (a
 * cloud-bitten moon, pines cut out of the dots, glitter on the water), but
 * the cast is his: a dinghy drawn to his width, an oar he holds in his own
 * hand, a jar of fireflies at the stern, lily pads. Three strokes, and in
 * the pause between them a firefly wanders too close to his mouth.
 *
 * The background is this file (code). The cast is cast.json (data); the
 * rings where the oar dips and the jar's glow ask the cast where they are.
 */
import { hash2, locate, noise2, orbit, scene, smoothstep, TERMINAL, twinkle, type Cast } from "tenten";
import data from "./cast.json" with { type: "json" };

const cast = data as unknown as Cast;
const W = 384;
const H = 216;
const LOOP = 8;
const FPS = 25;
const WATER = 160;

// ── tree line: everything below it is dark (shapes are absence of dots) ──
const GROUND: [number, number][] = [
  [0, 80], [20, 67], [95, 64], [104, 78], [112, 95], [160, 104], [205, 110],
  [260, 104], [310, 100], [322, 84], [384, 80],
];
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
/** [center x, tip y, spread] */
const PINES: [number, number, number][] = [
  [33, 40, 0.5], [48, 48, 0.42], [64, 30, 0.5], [85, 26, 0.55], [12, 58, 0.4],
  [139, 80, 0.3], [213, 92, 0.3], [329, 68, 0.45], [348, 54, 0.5], [377, 36, 0.55],
];
for (let x = 100; x < 330; x += 5) {
  const xc = x + hash2(x, 1, 7) * 4;
  PINES.push([xc, ground(xc) - 5 - hash2(x, 2, 7) * 13, 0.3]);
}
function inTrees(x: number, y: number): boolean {
  if (y > ground(x) + 2 * noise2(x / 3, 0, 3)) return true;
  for (const [xc, tip, spread] of PINES) {
    const d = y - tip;
    if (d < 0) continue;
    const tier = 0.5 + 0.5 * ((d % 7) / 7); // boughs: sawtooth edge
    if (Math.abs(x - xc) < d * spread * tier + 0.6) return true;
  }
  return false;
}

// ── moon: a big disc, its top lost in cloud and its lower right bitten ──
function moon(x: number, y: number): number {
  const row = Math.floor(y / 1.5);
  const rag = (hash2(row, 0, 11) - 0.5) * 7;
  const inDisc = Math.hypot(x - 240 + rag * 0.3, y - 20) < 82 + rag * 0.4;
  const aboveCut = y < 77 - 0.353 * (x - 193) + rag;
  return inDisc && aboveCut && y > 19 ? 1 : 0;
}

function sky(x: number, y: number, u: number): number {
  const [ox, oy] = orbit(u, 0.35);
  let v = 0.3 + 0.1 * noise2(x / 26 + ox, y / 10 + oy, 1);
  v += 0.17 * smoothstep(175, 70, Math.hypot(x - 240, (y - 30) * 1.3));
  const cloud = smoothstep(0.5, 0.8, noise2(x / 34 + ox * 2, y / 2.6 + oy, 2));
  v += 0.55 * cloud * smoothstep(34, 6, y);
  v += 0.7 * smoothstep(5, 0, y);
  v += 0.07 * (twinkle(x, y, u, 21) - 0.5);
  return Math.max(v, moon(x, y));
}

const blob = (x: number, y: number, cx: number, cy: number, rx: number, ry: number): number =>
  smoothstep(1.15, 0.35, Math.hypot((x - cx) / rx, (y - cy) / ry));

function glitter(x: number, y: number, u: number): number {
  const mask = Math.max(blob(x, y, 305, 178, 95, 16), blob(x, y, 85, 184, 110, 13), blob(x, y, 176, 205, 130, 11));
  const [ox, oy] = orbit(u, 0.9);
  const streak = noise2(x / 8 + ox, y / 1.6 + oy, 5);
  const glint = 0.62 * streak + 0.38 * twinkle(x, y, u, 31);
  return 0.68 * mask * smoothstep(0.36, 0.66, glint);
}

// ── what the cast does to the water: filled in below, from the cast itself ──
/** Moments the oar goes into the water, and where. */
const DIPS: { t: number; x: number; y: number }[] = [];
const JAR = { x: 0, y: 0 };

/** A ring that spreads from each dip and fades. */
function rings(x: number, y: number, t: number): number {
  let v = 0;
  for (const d of DIPS) {
    const age = (((t - d.t) % LOOP) + LOOP) % LOOP;
    if (age > 1.6) continue;
    const r = 3 + 20 * age;
    const off = Math.abs(Math.hypot(x - d.x, (y - d.y) * 3) - r);
    v = Math.max(v, 0.75 * (1 - age / 1.6) * smoothstep(2.4, 0.4, off));
  }
  return v;
}

/** The firefly jar lights the water round the stern, and flickers. */
function jarGlow(x: number, y: number, u: number): number {
  const flicker = 0.85 + 0.15 * Math.sin(2 * Math.PI * 10 * u);
  return 0.36 * flicker * smoothstep(20, 3, Math.hypot(x - JAR.x, (y - JAR.y) * 1.4));
}

function tone(x: number, y: number, t: number): number {
  const u = t / LOOP;
  if (y >= WATER) return Math.max(glitter(x, y, u), rings(x, y, t), jarGlow(x, y, u));
  if (!inTrees(x, y)) return sky(x, y, u);
  return hash2(Math.round(x), Math.round(y), 41) < 0.0015 ? 0.45 * twinkle(x, y, u, 43, 2) : 0;
}

const lake = scene({ width: W, height: H, loop: LOOP, fps: FPS, tone, dots: { ...TERMINAL, grain: 0.18 }, cast });

// one source of truth: the oar dips when its drawing turns to "o0"
const where = locate(cast, LOOP);
let before = where("remo", LOOP - 1 / FPS).frame;
for (let f = 0; f < LOOP * FPS; f++) {
  const t = f / FPS;
  const now = where("remo", t).frame;
  if (now === "o0" && before !== "o0") {
    const p = where("remo.agua", t);
    DIPS.push({ t, x: p.x, y: p.y });
  }
  before = now;
}
const jar = where("frasco", 0);
JAR.x = jar.x + jar.w / 2;
JAR.y = jar.y + jar.h / 2;

export default lake;
