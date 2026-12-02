/**
 * The character library introduces itself: maru hops in and croaks, koten
 * runs in and play-bows, tenbo walks in from the other side and scans like a
 * periscope, piyo dashes in, overshoots and pecks, moku drifts down and
 * puffs up; then everybody jumps. Each one is a single part from
 * `characters/`, timed with keys and moved with `go` and `jump`; the name
 * tags are small drawings that pop in with a `jump`.
 *
 * The loop closes on a cut: the dots flare for a moment, the cast is hidden
 * behind the flare and starts again from outside the canvas.
 */
import { halftone, hash2, scene, twinkle, type Cast } from "tenten";
import cast from "./cast.json" with { type: "json" };

const LOOP = 12;
const GROUND = 112;
const FINALE = 10.7;

function tone(x: number, y: number, t: number): number {
  // the cut: a flare that rises into the end of the loop and falls out of its start
  const cut = t > LOOP - 0.32 ? (t - (LOOP - 0.32)) / 0.32 : t < 0.2 ? 1 - t / 0.2 : 0;
  const since = t - FINALE;
  const cheer = since > 0 && since < 0.5 ? 0.5 * (1 - since / 0.5) : 0;
  // a strip of ground under their feet; below it stays clear for the names
  if (y > GROUND && y < GROUND + 9) return Math.max(0.24 + 0.2 * twinkle(x, y, t / LOOP, 2, 3), cut, cheer);
  if (y >= GROUND + 9) return Math.max(cut, cheer) * 0.6;
  const star = hash2(Math.floor(x / 4), Math.floor(y / 4), 5) < 0.05;
  return Math.max(star ? 0.15 + 0.35 * twinkle(x, y, t / LOOP, 7, 4) : 0, cut * 0.9, cheer);
}

export default scene({
  width: 340, height: 150, loop: LOOP, fps: 25,
  bg: "#1a1919", ink: "#7a7a7a", dots: { ...halftone(4), size: 0.8 },
  tone, cast: cast as unknown as Cast,
});
