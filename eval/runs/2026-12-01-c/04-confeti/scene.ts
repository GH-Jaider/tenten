/**
 * Clawd celebrates: squints, throws his arms up, hops, confetti falls.
 * Clawd (hand-drawn) lives in cast.json; the right arm (a mirror of the left)
 * and the confetti pieces are computed here.
 * Compare against docs/refs/clawd-confeti.png.
 */
import { halftone, hash2, scene, twinkle, type Cast, type Key, type Part } from "#tenten";
import base from "./cast.json" with { type: "json" };

const LOOP = 4;
const W = 104;
const H = 78;
const cast0 = base as unknown as Cast;

// right arm: the left one mirrored, same keys
const left = cast0.parts.find((p) => p.name === "arm-left")!;
const right: Part = { ...left, name: "arm-right", at: [16, left.at[1]], flip: true };

const SHAPES: [string[], string[]][] = [
  [[".CC.", ".CC.", ".CC.", ".CC."], ["....", "CCCC", "CCCC", "...."]], // bar tumbling
  [["CC..", "CC..", "..CC", "..CC"], ["..CC", "..CC", "CC..", "CC.."]], // two bits
  [["....", ".CC.", ".CC.", "...."], ["....", "..CC", "..CC", "...."]], // one bit
];
const COLORS = ["O", "P", "L"];
const N = 28;

function piece(i: number): Part {
  const r = (k: number) => hash2(i, k, 11);
  const color = COLORS[i % 3];
  const [a, b] = SHAPES[Math.floor(r(1) * 3)].map((rows) => rows.map((row) => row.replaceAll("C", color)));
  const fall = [2.08, 2.4, 2.72][Math.floor(r(2) * 3)];
  const keys: Key[] = [{ t: 0, frame: "a", at: [0, 0], ease: "hold" }];
  for (let k = 1; k * 0.32 < fall; k++) keys.push({ t: +(k * 0.32).toFixed(2), frame: k % 2 ? "b" : "a" });
  keys.push({ t: fall, at: [Math.round((r(3) - 0.5) * 12), H + 10] });
  keys.push({ t: +(fall + 0.08).toFixed(2), frame: "none" });
  return {
    name: `confetti-${i}`,
    // spread evenly across the width, jittered
    at: [Math.round(((i * 11) % N) * (W / N) + r(4) * 3 - 2), -6],
    frames: { a, b },
    keys,
    delay: +(0.96 + Math.floor(r(5) * 14) * 0.08).toFixed(2),
    sway: [{ axis: "x", amp: 1 + Math.round(r(6)), period: r(7) < 0.5 ? 1 : 2, phase: r(8) }],
    z: i % 3 === 0 ? -1 : 1, // a third fall behind him
  };
}

const cast: Cast = {
  palette: cast0.palette,
  parts: [...cast0.parts, right, ...Array.from({ length: N }, (_, i) => piece(i))],
};

/** A faint even grid; a few dots swell and settle. */
function tone(x: number, y: number, t: number): number {
  const i = Math.floor(x / 4);
  const j = Math.floor(y / 4);
  return hash2(i, j, 3) < 0.1 ? 0.2 + 0.25 * twinkle(i, j, t / LOOP, 5, 3) : 0.2;
}

export default scene({
  width: W, height: H, loop: LOOP, fps: 12.5,
  bg: "#171717", ink: "#474747", dots: { ...halftone(4), size: 0.6 },
  tone, cast,
});
