/**
 * Fishing at night: Clawd casts from his boat, waits, the float bobs twice,
 * something tugs, he fights it and yanks the float back out.
 * Everything drawn and timed is in cast.json; here is only the water.
 * Compare against docs/refs/clawd-bote-pesca.png.
 */
import { hash2, locate, noise2, orbit, scene, smoothstep, twinkle, type Cast } from "#tenten";
import data from "./cast.json" with { type: "json" };

const cast = data as unknown as Cast;
const LOOP = 8;
const WATER = 67;
const where = locate(cast, LOOP);

function tone(x: number, y: number, t: number): number {
  const u = t / LOOP;
  if (y < WATER - 1) {
    // a handful of faint stars
    const i = Math.floor(x);
    const j = Math.floor(y / 1.5);
    if (hash2(i, j, 7) > 0.9988) return 0.3 + 0.4 * twinkle(i, j, u, 3, 2);
    return 0;
  }
  const [ox, oy] = orbit(u, 0.9);
  // broken horizon line
  if (y < WATER + 0.6) return noise2(x / 7 + ox, 3, 9) > 0.42 ? 0.4 : 0;
  const glint = 0.62 * noise2(x / 9 + ox, y / 1.8 + oy, 5) + 0.38 * twinkle(x, y, u, 31);
  let v = 0.66 * smoothstep(0.47, 0.72, glint) * smoothstep(WATER - 2, WATER + 16, y);
  // rings around the float while it is in the water
  const float = where("float", t);
  if (float.frame !== "air") {
    const strong = float.frame !== "half";
    const d = Math.hypot((x - 22) / 2.4, y - 81);
    const r = ((t * (strong ? 6 : 3)) % 6);
    if (d < 7 && Math.abs(d - r) < 0.5) v = Math.max(v, strong ? 0.8 : 0.45);
  }
  return v;
}

export default scene({ width: 160, height: 120, loop: LOOP, fps: 25, tone, cast });
