/**
 * Picking apples. Daytime on paper: dark dots on a light background. Clawd
 * walks in with an empty basket, an apple wiggles loose from the tree and
 * drops into it, he hops and walks off; a new apple grows while he is away.
 * The tree, hill and cloud are dots; everything drawn by hand is in cast.json.
 */
import { halftone, noise2, orbit, scene, smoothstep, type Cast } from "#tenten";
import cast from "./cast.json" with { type: "json" };

const LOOP = 8;

/** The crown of the tree: a clump of circles [cx, cy, r]. */
const CROWN = [[156, 46, 34], [130, 52, 22], [182, 50, 24], [148, 26, 24], [174, 28, 22]];

function tone(x: number, y: number, t: number): number {
  const [cx, cy] = orbit(t / LOOP, 5);
  let d = Infinity;
  for (const [bx, by, r] of CROWN) d = Math.min(d, Math.hypot(x - bx, y - by) - r);
  if (d < 0) {
    if (d > -2.6) return 0.8; // bold outline
    const shade = smoothstep(-25, 30, (x - 152) * 0.5 + (y - 46)); // darker low and right
    return 0.2 + 0.26 * shade + 0.2 * noise2((x + cx) / 7, (y + cy) / 7, 2);
  }
  // trunk, flaring at the foot and into the crown
  const half = 6 + 4 * smoothstep(102, 119, y) + 3 * smoothstep(88, 72, y);
  const off = Math.abs(x - 158);
  if (y > 60 && y < 119 && off < half) return off > half - 2.6 || y > 116.6 ? 0.8 : 0.36;
  const hill = 112 - 9 * smoothstep(120, 204, x) + 4 * smoothstep(60, 0, x);
  if (y > hill) {
    const depth = (y - hill) / (153 - hill);
    return 0.12 + 0.5 * depth * depth + 0.12 * noise2((x + cx * 2) / 9, (y + cy) / 6, 4);
  }
  const cloud = Math.hypot((x - 54 + cx * 1.5) / 38, (y - 38) / 10);
  const puff = Math.hypot((x - 46 + cx * 1.5) / 18, (y - 30) / 9);
  if (Math.min(cloud, puff) < 1 && y < 42) return 0.22;
  return 0;
}

export default scene({
  width: 204, height: 153, loop: LOOP, fps: 25,
  bg: "#f3f2ee", ink: "#1c1c1c", dots: halftone(2),
  tone, cast: cast as unknown as Cast,
});
