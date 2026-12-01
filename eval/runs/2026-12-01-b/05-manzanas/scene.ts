/**
 * Picking apples: Clawd hops under the tree, an apple drops and lands in his
 * basket. Light paper, dark halftone dots; the tree, sun, cloud and ground
 * are drawn WITH dots. The whole cast is data in cast.json.
 */
import { halftone, hash2, locate, noise2, orbit, scene, twinkle, type Cast } from "#tenten";
import data from "./cast.json" with { type: "json" };

const cast = data as unknown as Cast;
const LOOP = 6;
const HORIZON = 64;
const where = locate(cast, LOOP);

/** Canopy: union of ellipses [cx, cy, rx, ry]. */
const CANOPY = [[58, 22, 14, 10], [80, 18, 20, 15], [104, 22, 20, 17], [90, 29, 20, 10]];
const CLOUD = [[24, 47, 13, 4], [30, 43, 7, 4.5], [17, 45, 6, 3]];

const inside = (bs: number[][], x: number, y: number): number =>
  Math.min(...bs.map(([cx, cy, rx, ry]) => Math.hypot((x - cx) / rx, (y - cy) / ry)));

function tone(x: number, y: number, t: number): number {
  const u = t / LOOP;
  // tree canopy: bold rim, rustling leaves inside
  const d = inside(CANOPY, x, y);
  if (d < 1) {
    if (d > 0.86) return 0.6;
    const [ox, oy] = orbit(u, 1.5);
    return noise2((x + ox * 4) / 6, (y + oy * 4) / 6, 2) > 0.55 ? 0.4 : 0.2;
  }
  // trunk
  if (Math.abs(x - 109) < 5 && y > 30 && y < 72) return Math.abs(x - 109) > 3 ? 0.6 : 0.2;
  if (y > HORIZON) {
    // Clawd's shadow, shrinking when he leaves the ground
    const c = where("clawd", t);
    const lift = 50 - c.y;
    if (y > 77 && y < 82 && x > c.x + 1 + lift && x < c.x + 31 - lift) return 0.8;
    const base = y > 74 ? 0.4 : 0.2;
    return hash2(Math.floor(x / 2), Math.floor(y / 2), 3) < 0.08 ? base + 0.3 * twinkle(x, y, u, 5, 2) : base;
  }
  // sun with turning rays
  const sd = Math.hypot(x - 17, y - 14) / 8;
  if (sd < 1) return sd > 0.72 ? 0.8 : 0.2;
  if (sd > 1.35 && sd < 1.95) {
    const a = (Math.atan2(y - 14, x - 17) / (2 * Math.PI)) * 8 + u;
    if (a - Math.floor(a) < 0.35) return 0.4;
  }
  // a cloud drifting and coming back
  const [cx] = orbit(u, 4);
  const cd = inside(CLOUD, x + cx, y);
  if (cd < 1) return cd > 0.7 ? 0.4 : 0.2;
  return 0;
}

export default scene({
  width: 120, height: 90, loop: LOOP, fps: 12.5,
  bg: "#f3f2ee", ink: "#1a1a1a", dots: halftone(2),
  tone, cast,
});
