/**
 * Daytime on paper: dark dots on a light background. Three apples fall:
 * Clawd runs left for the first, right for the second, and the third lands
 * on his head and bounces into the basket. An invisible "rig" part carries
 * him sideways while his own keys handle the dips and hops. Compare against
 * docs/refs/clawd-canasta-claro.png.
 */
import { halftone, noise2, orbit, scene, smoothstep, type Cast } from "#tenten";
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

/** Clawd is drawn at 3 art pixels per block; the landscape is laid out in
 *  blocks, so divide. */
function tone(ax: number, ay: number, t: number): number {
  const x = ax / 3;
  const y = ay / 3;
  const u = t / LOOP;
  const [cx] = orbit(u, 1.5);
  const hill = 37 - 5 * smoothstep(40, 68, x); // the ground rises to the right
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
