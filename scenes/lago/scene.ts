/**
 * Lake at night: a cloud-bitten moon, pines in silhouette, glitter on the
 * water, Clawd rowing a small boat. Acceptance scene for step 1 — compare
 * against docs/refs/clawd-bote-lago.png.
 *
 * The background is this file (code). The boat and Clawd are cast.json (data).
 */
import { hash2, noise2, orbit, scene, smoothstep, TERMINAL, twinkle, type Cast } from "#tenten";
import cast from "./cast.json" with { type: "json" };

const W = 384;
const H = 216;
const LOOP = 8;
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
  const rag = (hash2(row, 0, 11) - 0.5) * 7; // each bar ends where it likes
  const inDisc = Math.hypot(x - 240 + rag * 0.3, y - 20) < 82 + rag * 0.4;
  const aboveCut = y < 77 - 0.353 * (x - 193) + rag;
  return inDisc && aboveCut && y > 19 ? 1 : 0;
}

function sky(x: number, y: number, u: number): number {
  const [ox, oy] = orbit(u, 0.35);
  let v = 0.3 + 0.1 * noise2(x / 26 + ox, y / 10 + oy, 1);
  // glow around the moon
  v += 0.17 * smoothstep(175, 70, Math.hypot(x - 240, (y - 30) * 1.3));
  // cloud streaks up high, and a bright rim at the very top
  const cloud = smoothstep(0.5, 0.8, noise2(x / 34 + ox * 2, y / 2.6 + oy, 2));
  v += 0.55 * cloud * smoothstep(34, 6, y);
  v += 0.7 * smoothstep(5, 0, y);
  // the air shimmers a little
  v += 0.07 * (twinkle(x, y, u, 21) - 0.5);
  return Math.max(v, moon(x, y));
}

const blob = (x: number, y: number, cx: number, cy: number, rx: number, ry: number): number =>
  smoothstep(1.15, 0.35, Math.hypot((x - cx) / rx, (y - cy) / ry));

function water(x: number, y: number, u: number): number {
  const mask = Math.max(blob(x, y, 305, 178, 95, 16), blob(x, y, 85, 184, 110, 13), blob(x, y, 176, 205, 130, 11));
  const [ox, oy] = orbit(u, 0.9);
  const streak = noise2(x / 8 + ox, y / 1.6 + oy, 5);
  const glint = 0.62 * streak + 0.38 * twinkle(x, y, u, 31);
  return 0.68 * mask * smoothstep(0.36, 0.66, glint);
}

function tone(x: number, y: number, t: number): number {
  const u = t / LOOP;
  if (y >= WATER) return water(x, y, u);
  if (!inTrees(x, y)) return sky(x, y, u);
  // a few stray lights in the dark
  return hash2(Math.round(x), Math.round(y), 41) < 0.0015 ? 0.45 * twinkle(x, y, u, 43, 2) : 0;
}

export default scene({ width: W, height: H, loop: LOOP, fps: 12.5, tone, dots: { ...TERMINAL, grain: 0.18 }, cast: cast as unknown as Cast });
