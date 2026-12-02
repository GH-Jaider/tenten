/**
 * Clawd celebrates: a blink, a crouch, a jump with both arms thrown up and a
 * squint of joy, two more little hops, while confetti pops from his hands and
 * falls on both sides of him (never across the face). Drawings and timing are
 * in cast.json; only the background is here.
 */
import { halftone, hash2, scene, twinkle, type Cast } from "tenten";
import cast from "./cast.json" with { type: "json" };

const LOOP = 4;
const POP = 1.12; // the burst in cast.json
const FLOOR = 132; // where his feet stand

/** A faint grid, a floor of fatter dots, and a flash when the confetti pops. */
function tone(x: number, y: number, t: number): number {
  const since = t - POP;
  const flash = since > 0 && since < 0.5 ? 0.25 * (1 - since / 0.5) : 0;
  if (y >= FLOOR && y < FLOOR + 8) return 0.75;
  const lively = hash2(Math.floor(x / 8), Math.floor(y / 8), 5) < 0.1;
  return 0.2 + flash + (lively ? 0.4 * twinkle(x, y, t / LOOP, 3, 2) : 0);
}

export default scene({
  width: 208, height: 156, loop: LOOP, fps: 25,
  bg: "#181818", ink: "#6e6e6e", dots: { ...halftone(8), size: 0.7 },
  tone, cast: cast as unknown as Cast,
});
