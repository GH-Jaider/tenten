/**
 * maru the frog waves a sparkler under a tree, by a pond, and paints an arc
 * of light. The same machinery as scenes/chispa: the tip hangs from his hand
 * and moves with a `swing` (fixed length), the stick is a `line` from hand to
 * tip, and the tone asks where the tip has just been and swells the dots
 * there. maru's eyes follow the tip, he blinks, crouches, hops for joy and
 * croaks on landing; the pond at his feet mirrors the arc, squashed.
 * Compare against docs/refs/clawd-chispa.png.
 */
import { halftone, hash2, locate, orbit, scene, smoothstep, twinkle, type Cast } from "tenten";
import data from "./cast.json" with { type: "json" };

const cast = data as unknown as Cast;
const LOOP = 4;
/** In blocks of 2 art pixels: maru's feet stand on art y 66. */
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

/** The pond beside maru, in blocks. */
const POND = { cx: 50, cy: 36, rx: 9, ry: 2.6 };

/** The dots sit every 2 art pixels, one per block of maru (scale 2), and the
 *  landscape is laid out in blocks. */
function tone(ax: number, ay: number, t: number): number {
  const x = ax / 2;
  const y = ay / 2;
  const u = t / LOOP;
  const path = trailNow(t);
  let light = 0;
  path.forEach((p, k) => {
    if (Math.hypot(ax - p.x, ay - p.y) < 5.5) light = Math.max(light, 1 - k / TRAIL);
  });
  if (y > GROUND) {
    const d = Math.hypot((x - POND.cx) / POND.rx, (y - POND.cy) / POND.ry);
    if (d < 1) {
      // dark water: a bright rim, a few glints, and the arc upside down
      const surface = 2 * GROUND;
      let glow = 0;
      path.forEach((p, k) => {
        const my = surface + (surface - p.y) * 0.25;
        if (Math.hypot((ax - p.x) / 5, (ay - my) / 1.6) < 1) glow = Math.max(glow, 0.85 * (1 - k / TRAIL));
      });
      const glint = hash2(Math.floor(x), Math.floor(y), 9) < 0.14 ? 0.35 * twinkle(x, y, u, 7, 3) : 0;
      return Math.max(glow, glint, d > 0.84 ? 0.5 : 0);
    }
    const base = hash2(Math.floor(x), Math.floor(y), 3) < 0.06 ? 0.2 + 0.4 * twinkle(x, y, u, 5, 2) : 0.2;
    return Math.max(base, light);
  }
  const [sx] = orbit(u, 0.7); // the canopy sways
  const [cx] = orbit(u, 1.2, 1); // the clouds drift and come back
  let v = 0;
  if (x > 12 && x < 15 && y > 22) v = 0.5; // trunk
  if (Math.abs(x - 11.5 - (26 - y) * 0.6) < 1 && y > 20 && y < 26) v = 0.5; // a branch up
  if (x > 14 && x < 22 && Math.abs(y - (23.5 - (x - 14) * 0.45)) < 0.8) v = 0.5; // a branch over maru
  v = Math.max(
    v,
    blob(x + sx, y, 8.5, 15, 4.5, 3.6),
    blob(x + sx, y, 16.5, 16, 4.5, 4),
    blob(x + sx * 0.6, y, 3, 17, 3.5, 2.6),
    blob(x + sx * 0.8, y, 23.5, 17.5, 4.5, 3),
  );
  v = Math.max(v, blob(x + cx, y, 31, 11, 11, 4.2), blob(x + cx, y, 50, 13, 7, 3.4), blob(x + cx, y, 58, 16.5, 5, 2.6));
  return Math.max(v, light);
}

export default scene({
  width: 128, height: 96, loop: LOOP, fps: 25,
  bg: "#181818", ink: "#9a9a9a", dots: halftone(2),
  tone, cast,
});
