/**
 * The canvas is fine (208 px) and Clawd is drawn at 4 px per block, so he
 * hops and the confetti falls in steps much smaller than he is. That is what
 * makes it smooth.
 *
 * Clawd celebrates: he grooves, crouches, flips a full turn in the air (a
 * quarter at a time, with `turn` in his keys), lands, throws his arms up and
 * confetti bursts from both hands while the whole background flashes. Compare against
 * docs/refs/clawd-confeti.png.
 */
import { halftone, hash2, scene, twinkle, type Cast } from "#tenten";
import cast from "./cast.json" with { type: "json" };

const LOOP = 4;
const BURST = 2.2;

/** A faint grid where one dot in twelve swells now and then. */
function tone(x: number, y: number, t: number): number {
  const lively = hash2(Math.floor(x / 8), Math.floor(y / 8), 9) < 0.08;
  // every dot swells for a moment when the confetti goes off
  const since = t - BURST;
  const flash = since > 0 && since < 0.6 ? 0.6 * (1 - since / 0.6) : 0;
  return 0.2 + flash + (lively ? 0.4 * twinkle(x, y, t / LOOP, 3, 2) : 0);
}

export default scene({
  width: 208, height: 156, loop: LOOP, fps: 25,
  bg: "#181818", ink: "#6e6e6e", dots: { ...halftone(8), size: 0.7 },
  tone, cast: cast as unknown as Cast,
});
