/**
 * Picking apples, daytime on paper: dark dots on a light background.
 * Clawd walks under the tree with his basket, an apple shakes loose and
 * drops into it, he hops and walks back. The tree, cloud and ground are
 * dots in the tone; the apples and everything that moves are in cast.json.
 */
import { halftone, twinkle, noise2, orbit, scene, smoothstep, type Cast } from "tenten";
import cast from "./cast.json" with { type: "json" };

const LOOP = 8;

/** The crown of the tree: three overlapping blobs. Below 1 is inside. */
function crown(x: number, y: number): number {
  return Math.min(
    Math.hypot((x - 160) / 46, (y - 40) / 32),
    Math.hypot((x - 128) / 22, (y - 54) / 18),
    Math.hypot((x - 188) / 24, (y - 56) / 20),
  );
}

function tone(x: number, y: number, t: number): number {
  const u = t / LOOP;
  const [cx, cy] = orbit(u, 7);
  const ground = 121 - 5 * smoothstep(110, 200, x);
  if (y > ground) {
    const depth = (y - ground) / (153 - ground);
    return 0.14 + 0.5 * depth * depth + 0.08 * noise2(x / 9 + cx * 0.3, y / 6, 4) + 0.08 * twinkle(x, y, u, 1);
  }
  const c = crown(x, y);
  if (c < 1) {
    if (c > 0.9) return 0.78; // bold outline
    return 0.24 + 0.2 * noise2((x + cx) / 7, (y + cy) / 7, 7) + 0.16 * twinkle(x, y, u, 2); // leaves, drifting
  }
  // trunk, widening at the foot
  const half = 6 + 4 * smoothstep(100, 121, y);
  if (y > 66 && Math.abs(x - 164) < half) return Math.abs(x - 164) > half - 2 ? 0.78 : 0.42;
  // a cloud drifting on the left
  const cloud = Math.hypot((x - 52 + cx) / 38, (y - 34) / 9);
  const puff = Math.hypot((x - 42 + cx) / 17, (y - 26) / 9);
  if (Math.min(cloud, puff) < 1 && y < 40) return 0.22;
  return 0;
}

export default scene({
  width: 204, height: 153, loop: LOOP, fps: 25,
  bg: "#f3f2ee", ink: "#1c1c1c", dots: halftone(2),
  tone, cast: cast as unknown as Cast,
});
