/**
 * Clawd waves a sparkler and paints an arc of light. The wand is rigid: its
 * tip hangs from his hand anchor and moves with a `swing` (a fixed length,
 * pointing right at rest), so the stick, a `line` from hand to tip, never
 * changes length, and the arm only lifts a pixel or two so it stays joined
 * to the body. The background asks where the tip has just been and swells
 * the dots there, so the arc glows and fades behind it.
 * Compare against docs/refs/clawd-chispa.png.
 */
import { halftone, hash2, locate, orbit, scene, smoothstep, twinkle, type Cast } from "tenten";
import data from "./cast.json" with { type: "json" };

const cast = data as unknown as Cast;
const LOOP = 4;
const GROUND = 33;
const where = locate(cast, LOOP);

/** Where the tip was over the last second, newest first (worked out once per frame). */
const TRAIL = 14;
let trailAt = NaN;
let trail: { x: number; y: number }[] = [];
function trailNow(t: number): { x: number; y: number }[] {
  if (t !== trailAt) {
    trail = Array.from({ length: TRAIL }, (_, k) => where("tip", t - k * 0.08));
    trailAt = t;
  }
  return trail;
}

/** A soft-edged blob: faint inside, bold at the rim, nothing outside. */
function blob(x: number, y: number, cx: number, cy: number, rx: number, ry: number): number {
  const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
  return d > 1 ? 0 : 0.2 + 0.3 * smoothstep(0.5, 0.95, d);
}

/** Clawd is drawn at 2 art pixels per block; the dots sit every 2 art
 *  pixels, one per block, and the landscape is laid out in blocks. */
function tone(ax: number, ay: number, t: number): number {
  const x = ax / 2;
  const y = ay / 2;
  const u = t / LOOP;
  let light = 0;
  trailNow(t).forEach((p, k) => {
    const d = Math.hypot(ax - p.x, ay - p.y);
    if (d < 5.5) light = Math.max(light, 1 - k / TRAIL);
  });
  if (y > GROUND) {
    const base = hash2(Math.floor(x), Math.floor(y), 3) < 0.06 ? 0.2 + 0.4 * twinkle(x, y, u, 5, 2) : 0.2;
    return Math.max(base, light);
  }
  const [sx] = orbit(u, 0.7); // the canopy sways
  const [cx] = orbit(u, 1.2, 1); // the clouds drift and come back
  let v = 0;
  if (x > 12 && x < 15 && y > 22) v = 0.5; // trunk
  if (Math.abs(x - 11.5 - (26 - y) * 0.6) < 1 && y > 20 && y < 26) v = 0.5; // a branch
  v = Math.max(v, blob(x + sx, y, 8.5, 15, 4.5, 3.6), blob(x + sx, y, 16.5, 16, 4.5, 4), blob(x + sx * 0.6, y, 3, 17, 3.5, 2.6));
  v = Math.max(v, blob(x + cx, y, 28, 12, 11, 4.2), blob(x + cx, y, 47, 14, 7, 3.4), blob(x + cx, y, 54, 17, 5, 2.6));
  return Math.max(v, light);
}

export default scene({
  width: 116, height: 96, loop: LOOP, fps: 25,
  bg: "#181818", ink: "#9a9a9a", dots: halftone(2),
  tone, cast,
});
