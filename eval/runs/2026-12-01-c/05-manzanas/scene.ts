/**
 * Picking apples: Clawd holds a basket under an apple tree drawn with dots;
 * an apple wobbles, falls and lands in the basket. Light paper, dark dots.
 * Compare against docs/refs/clawd-canasta-claro.png.
 */
import { halftone, hash2, noise2, orbit, scene, smoothstep, twinkle, type Cast } from "#tenten";
import cast from "./cast.json" with { type: "json" };

const LOOP = 6;

/** Distance to a leafy lump: below 1 is inside. */
function lump(x: number, y: number, cx: number, cy: number, rx: number, ry: number): number {
  return Math.hypot((x - cx) / rx, (y - cy) / ry);
}

/** Ragged, sparse cloud. */
function cloud(x: number, y: number, cx: number, cy: number, rx: number, ry: number): number {
  const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
  return 1 - d + (noise2(x / 5, y / 2.5, 7) - 0.5) * 0.7 > 0.12 ? 0.2 : 0;
}

function tone(x: number, y: number, t: number): number {
  const u = t / LOOP;
  const top = 68 - 9 * smoothstep(84, 132, x); // ground line, a hill to the right
  let v = 0;
  if (y > top) {
    const [ox] = orbit(u, 8);
    v = 0.2 + 0.4 * smoothstep(top, 100, y) + 0.16 * (noise2((x + ox) / 7, y / 4, 2) - 0.5);
    if (hash2(Math.floor(x), Math.floor(y), 3) < 0.2) v += 0.3 * twinkle(x, y, u, 5, 2);
  }
  // trunk, flaring at the foot
  const half = 4 + 3 * smoothstep(62, 72, y);
  const dx = Math.abs(x - 28);
  if (y > 34 && y < 73 && dx < half) v = Math.max(v, dx > half - 1.5 ? 0.7 : 0.4);
  // canopy
  const [lx, ly] = orbit(u, 1.5);
  const d = Math.min(lump(x, y, 18, 23, 21, 15), lump(x, y, 43, 21, 21, 16), lump(x, y, 30, 12, 20, 11))
    + 0.1 * (noise2((x + lx) / 5, (y + ly) / 5, 4) - 0.5); // the rim rustles
  if (d < 1) {
    let c = 0.2 + 0.4 * smoothstep(0.8, 0.97, d);
    if (c < 0.3 && hash2(Math.floor(x), Math.floor(y), 9) < 0.3) c += 0.35 * twinkle(x, y, u, 11, 3);
    v = Math.max(v, c);
  }
  // clouds drift and come back
  const [cx] = orbit(u, 7);
  v = Math.max(v, cloud(x + cx, y, 102, 20, 24, 7), cloud(x + cx, y, 116, 26, 16, 5), cloud(x - cx, y, 84, 6, 14, 4));
  return v;
}

export default scene({
  width: 132, height: 100, loop: LOOP, fps: 12.5,
  bg: "#f3f2ee", ink: "#1a1a1a", dots: halftone(1),
  tone, cast: cast as unknown as Cast,
});
