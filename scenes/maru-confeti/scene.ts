/**
 * maru the frog celebrates on a lily pad, after scenes/confeti. He grooves,
 * crouches, flips a full turn in the air (a quarter at a time, with `turn`
 * keys, each nudged so his body keeps its middle: he is wide and flat, not
 * square like Clawd), lands, throws his front legs up and confetti bursts
 * from both while the whole background flashes.
 *
 * maru is one part with many drawings (from characters/maru.json, plus new
 * ones of the same 20×9 size). He has no arm parts: the legs going up are
 * drawings, and the confetti comes from hand anchors with one point per drawing. The pad
 * dips under him with the same numbers in its keys, and the pond below
 * ripples when he takes off and lands. Compare against
 * docs/refs/clawd-confeti.png.
 */
import { halftone, hash2, locate, noise2, orbit, scene, twinkle, type Cast, type Emit, type Move, type Part } from "tenten";
import data from "./cast.json" with { type: "json" };

const LOOP = 4;
const cast = data as unknown as Cast;

// Times and places come from the cast, so a retouch in the Studio carries over.
const maru = cast.parts.find((p) => p.name === "maru") as Part;
const hop = maru.moves!.find((m) => m.do === "jump") as Extract<Move, { do: "jump" }>;
const TAKEOFF = hop.t;
const LAND = hop.t + hop.dur;
const BURST = (cast.parts.find((p) => p.name === "confeti-izq") as Emit).emit.burst![0];
const pad = locate(cast, LOOP)("lirio", 0);
/** The pond's surface, halfway down the pad. */
const WATER = pad.y + pad.h / 2;
const MID = pad.x + pad.w / 2;

const since = (t: number, at: number): number => (((t - at) % LOOP) + LOOP) % LOOP;

/** A ring on the water spreading out from under the pad. */
function ripple(x: number, y: number, s: number, strength: number): number {
  if (s > 1.6) return 0;
  const r = pad.w / 2 - 6 + 50 * s;
  const d = Math.hypot(x - MID, (y - WATER) * 3);
  return strength * (1 - s / 1.6) * Math.max(0, 1 - Math.abs(d - r) / 10);
}

/** Above the water, the faint grid of scenes/confeti where one dot in twelve
 *  swells now and then; below it, a pond that shimmers and rings. Every dot
 *  swells for a moment when the confetti goes off. */
function tone(x: number, y: number, t: number): number {
  const s = since(t, BURST);
  const flash = s < 0.6 ? 0.6 * (1 - s / 0.6) : 0;
  if (y < WATER) {
    const lively = hash2(Math.floor(x / 8), Math.floor(y / 8), 9) < 0.08;
    return 0.2 + flash + (lively ? 0.4 * twinkle(x, y, t / LOOP, 3, 2) : 0);
  }
  const [dx] = orbit(t / LOOP, 16);
  const shimmer = 0.2 * noise2((x + dx) / 24, y / 8, 4);
  const surface = y < WATER + 8 ? 0.15 : 0;
  // the flash is softer on the water so the landing ring still shows
  return 0.42 + surface + shimmer + 0.3 * flash + ripple(x, y, since(t, LAND), 0.6) + ripple(x, y, since(t, TAKEOFF), 0.35);
}

export default scene({
  width: 208, height: 156, loop: LOOP, fps: 25,
  bg: "#181818", ink: "#6e6e6e", dots: { ...halftone(8), size: 0.7 },
  tone, cast,
});
