/**
 * Fishing at night: Clawd in his boat on a dark lake. He waits, the float
 * nibbles twice, something tugs, he yanks a fish out, it slips the hook and
 * he casts again. Everything drawn is in cast.json; this file is the lake.
 */
import { hash2, locate, noise2, orbit, scene, smoothstep, TERMINAL, twinkle, type Cast } from "tenten";
import data from "./cast.json" with { type: "json" };

const cast = data as unknown as Cast;
const W = 216;
const H = 130;
const LOOP = 8;
const WATER = 84;
const where = locate(cast, LOOP);

// ── far shore: dark below this line, pines standing on it ──
const GROUND: [number, number][] = [
  [0, 42], [12, 36], [50, 34], [56, 42], [62, 50], [90, 55], [118, 58],
  [146, 55], [170, 52], [178, 44], [216, 42],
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
  [18, 21, 0.5], [27, 26, 0.42], [36, 15, 0.5], [47, 13, 0.55], [6, 30, 0.4],
  [76, 42, 0.3], [116, 48, 0.3], [183, 36, 0.45], [194, 28, 0.5], [210, 18, 0.55],
];
for (let x = 56; x < 180; x += 4) {
  const xc = x + hash2(x, 1, 7) * 3;
  PINES.push([xc, ground(xc) - 3 - hash2(x, 2, 7) * 8, 0.3]);
}
function inTrees(x: number, y: number): boolean {
  if (y > ground(x) + noise2(x / 3, 0, 3)) return true;
  for (const [xc, tip, spread] of PINES) {
    const d = y - tip;
    if (d < 0) continue;
    const tier = 0.5 + 0.5 * ((d % 5) / 5);
    if (Math.abs(x - xc) < d * spread * tier + 0.6) return true;
  }
  return false;
}

// ── moon: a big disc, top lost in cloud, lower right bitten ──
function moon(x: number, y: number): number {
  const rag = (hash2(Math.floor(y / 1.5), 0, 11) - 0.5) * 5;
  const inDisc = Math.hypot(x - 128 + rag * 0.3, y - 10) < 44 + rag * 0.4;
  const aboveCut = y < 44 - 0.2 * (x - 102) + rag;
  return inDisc && aboveCut && y > 9 ? 1 : 0;
}

function sky(x: number, y: number, u: number): number {
  const [ox, oy] = orbit(u, 0.35);
  let v = 0.44 + 0.12 * noise2(x / 16 + ox, y / 7 + oy, 1);
  v += 0.17 * smoothstep(95, 38, Math.hypot(x - 128, (y - 16) * 1.3));
  const cloud = smoothstep(0.5, 0.8, noise2(x / 22 + ox * 2, y / 2.2 + oy, 2));
  v += 0.55 * cloud * smoothstep(20, 4, y);
  v += 0.7 * smoothstep(4, 0, y);
  v += 0.07 * (twinkle(x, y, u, 21) - 0.5);
  return Math.max(v, moon(x, y));
}

const blob = (x: number, y: number, cx: number, cy: number, rx: number, ry: number): number =>
  smoothstep(1.15, 0.35, Math.hypot((x - cx) / rx, (y - cy) / ry));

function water(x: number, y: number, t: number): number {
  const u = t / LOOP;
  const mask = Math.max(blob(x, y, 176, 98, 58, 11), blob(x, y, 40, 103, 62, 9), blob(x, y, 100, 121, 80, 8));
  const [ox, oy] = orbit(u, 0.9);
  const glint = 0.62 * noise2(x / 8 + ox, y / 1.6 + oy, 5) + 0.38 * twinkle(x, y, u, 31);
  let v = 0.68 * mask * smoothstep(0.36, 0.66, glint) * smoothstep(WATER, WATER + 5, y);
  // rings around the float while it sits in the water
  const float = where("float", t);
  if (float.frame !== "air") {
    const d = Math.hypot((x - float.x - 2) / 4.4, (y - float.y - 5) / 2);
    const ring = (d - ((t * 3) % 6) + 6) % 6;
    const strong = float.frame === "up" ? 0.4 : 0.75;
    if (d < (float.frame === "up" ? 6 : 10) && d > 1 && ring < 0.8) v = Math.max(v, strong);
  }
  // rings where the fish fell back in
  const since = t - 5.08;
  if (since > 0 && since < 1.4) {
    const d = Math.hypot((x - 82) / 4.4, (y - 102) / 2);
    if (Math.abs(d - since * 7) < 0.5) v = Math.max(v, 0.7 * (1 - since / 1.4));
  }
  return v;
}

function tone(x: number, y: number, t: number): number {
  if (y >= WATER) return water(x, y, t);
  if (!inTrees(x, y)) return sky(x, y, t / LOOP);
  return hash2(Math.round(x), Math.round(y), 41) < 0.0015 ? 0.45 * twinkle(x, y, t / LOOP, 43, 2) : 0;
}

export default scene({ width: W, height: H, loop: LOOP, fps: 25, tone, dots: { ...TERMINAL, grain: 0.18 }, cast });
