/**
 * Clawd fishing from his boat: casts, waits, two nibbles, a tug, a yank.
 * The rod and the fishing line are `line` parts between moving points, so
 * nothing here is computed: the whole cast is cast.json.
 * Compare against docs/refs/clawd-bote-pesca.png.
 */
import { locate, noise2, orbit, scene, smoothstep, TERMINAL, twinkle, type Cast } from "tenten";
import data from "./cast.json" with { type: "json" };

const cast = data as unknown as Cast;
const LOOP = 8;
const WATER = 60;
const where = locate(cast, LOOP);

/** The cast is drawn at K art pixels per block and the water is laid out in
 *  blocks, so the motion is fine and the look stays the same. */
const K = 2;
function tone(ax: number, ay: number, t: number): number {
  const x = ax / K;
  const y = ay / K;
  const u = t / LOOP;
  if (y < WATER) return 0;
  const [ox, oy] = orbit(u, 0.9);
  const glint = 0.62 * noise2(x / 8 + ox, y / 1.6 + oy, 5) + 0.38 * twinkle(x, y, u, 31);
  let v = 0.6 * smoothstep(0.4, 0.68, glint) * smoothstep(WATER, WATER + 6, y);
  // rings around the float while it sits in the water
  const float = where("float", t);
  if (float.frame !== "air") {
    const d = Math.hypot((x - float.x / K) / 2.2, y - float.y / K - 2);
    const ring = (d - (t * 3) % 6 + 6) % 6;
    if (d < 9 && ring < 0.8) v = Math.max(v, float.frame === "dip" ? 0.7 : 0.4);
  }
  return v;
}

export default scene({ width: 96 * K, height: 80 * K, loop: LOOP, fps: 25, tone, dots: { ...TERMINAL, pitch: [K, 1.5 * K] }, cast });
