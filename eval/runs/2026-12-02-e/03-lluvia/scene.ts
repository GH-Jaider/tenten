/**
 * Clawd under an umbrella in the rain. The drawings, the rain, the drips
 * and the splashes are in cast.json; this file is only the background:
 * clouds, far rain, the ground and a puddle whose rings spread.
 */
import { halftone, hash2, orbit, scene, smoothstep, twinkle, type Cast } from "tenten";
import data from "./cast.json" with { type: "json" };

const cast = data as unknown as Cast;
const LOOP = 6;
const GROUND = 40; // in blocks of 3 art pixels, like Clawd's

function blob(x: number, y: number, cx: number, cy: number, rx: number, ry: number): number {
  const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
  return d > 1 ? 0 : 0.35 + 0.45 * smoothstep(0.4, 0.95, d);
}

/** A puddle: dark water, a bright rim, rings that spread out and repeat. */
function puddle(x: number, y: number, u: number, cx: number, cy: number, rx: number, ry: number, phase: number): number {
  const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
  if (d > 1) return -1;
  if (d > 0.82) return 0.6;
  const ring = (((d * 1.3 - u * 6 + phase) % 1) + 1) % 1;
  return ring < 0.34 ? 0.75 : 0;
}

function tone(ax: number, ay: number, t: number): number {
  const x = Math.floor(ax / 3);
  const y = Math.floor(ay / 3);
  const u = t / LOOP;
  if (y >= GROUND) {
    const p = Math.max(puddle(x, y, u, 15, 45, 14, 4.6, 0), puddle(x, y, u, 61, 45.5, 9, 3.6, 0.5));
    if (p >= 0) return p;
    return hash2(x, y, 3) < 0.06 ? 0.2 + 0.4 * twinkle(x, y, u, 5, 2) : 0.2;
  }
  const [cx] = orbit(u, 1.5, 1);
  let v = Math.max(
    blob(x + cx, y, 12, 5, 13, 4.5), blob(x + cx, y, 36, 3.5, 15, 4.5),
    blob(x - cx, y, 58, 6, 12, 4), blob(x - cx, y, 71, 3, 8, 3.5),
  );
  // far rain, only to the sides of the umbrella
  if (v === 0 && y > 6 && (x < 17 || x > 58)) {
    const row = (((y - Math.floor(u * 120)) % 40) + 40) % 40;
    if (hash2(x, row, 7) < 0.07) v = 0.25;
  }
  return v;
}

export default scene({
  width: 220, height: 150, loop: LOOP, fps: 25,
  bg: "#181818", ink: "#9a9a9a", dots: halftone(3),
  tone, cast,
});
