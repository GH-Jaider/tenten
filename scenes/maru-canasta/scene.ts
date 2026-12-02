/**
 * scenes/canasta with maru the frog. Daytime on paper: dark dots on a light
 * background. Three apples fall: maru hops left for the first, turns and
 * hops right for the second, and the third bonks him between the eyes and
 * bounces into the basket. He hops for joy, hops home and licks the three
 * apples out of the basket with his tongue: that empties it for the loop.
 *
 * maru is one part with drawings of the same size as characters/maru.json,
 * redrawn with his front arm holding the basket (the arm of his "senala"
 * pose). He runs by hopping: `jump` moves with `to`, no rig. Facing left he
 * is mirrored with a `flip` key; the basket hangs from a "grip" anchor that
 * mirrors with him. The tongue is a `line` from his mouth to a keyed tip.
 */
import { halftone, noise2, orbit, scene, smoothstep, type Cast } from "tenten";
import cast from "./cast.json" with { type: "json" };

const LOOP = 8;

/** A rounded frame drawn with dots: bold outline, faint inside. */
function sign(x: number, y: number): number {
  const dx = Math.max(0, Math.abs(x - 50) - 4);
  const dy = Math.max(0, Math.abs(y - 25) - 6);
  const d = Math.hypot(dx, dy); // distance from an inner box: rounds the corners
  if (d > 5.2 || y > 35.5) return 0;
  if (d > 4.3 || y > 34.6) return 0.75;
  // a leaf inside
  const leaf = Math.hypot((x - 50) / 4.2, (y - 26) / 5);
  return leaf < 1 ? 0.3 + 0.3 * smoothstep(1, 0.4, leaf) : 0.12;
}

/** maru is drawn at 3 art pixels per block; the landscape is laid out in
 *  blocks, so divide. */
function tone(ax: number, ay: number, t: number): number {
  const x = ax / 3;
  const y = ay / 3;
  const u = t / LOOP;
  const [cx] = orbit(u, 1.5);
  const hill = 39 - 5 * smoothstep(40, 68, x); // lower than Clawd's: maru is short
  if (y > hill) {
    const depth = (y - hill) / (51 - hill);
    return 0.12 + 0.55 * depth * depth + 0.08 * noise2(x / 3 + cx * 0.3, y / 2, 4);
  }
  const cloud = Math.hypot((x - 24 + cx) / 13, (y - 14) / 3.6);
  const puff = Math.hypot((x - 20 + cx) / 6, (y - 11.5) / 3);
  if (Math.min(cloud, puff) < 1 && y < 16.5) return 0.22;
  return sign(x, y);
}

export default scene({
  width: 204, height: 153, loop: LOOP, fps: 25,
  bg: "#f3f2ee", ink: "#1c1c1c", dots: halftone(2),
  tone, cast: cast as unknown as Cast,
});
