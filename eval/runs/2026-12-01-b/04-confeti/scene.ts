/**
 * Clawd celebrates: squat, jump with arms thrown up and eyes squinting, a
 * second small hop, while confetti tumbles down around him.
 * Compare against docs/refs/clawd-confeti.png.
 *
 * Clawd (hand-drawn, retouchable) lives in cast.json. The confetti is
 * computed here: 34 pieces, each a fall written as keys every 0.24 s that
 * flip the drawing (tall, diagonal, wide, diagonal) and zigzag sideways.
 */
import { halftone, hash2, scene, twinkle, type Cast, type Key, type Part } from "#tenten";
import base from "./cast.json" with { type: "json" };

const LOOP = 4;
const W = 104;
const H = 78;
const STEP = 0.24;

function drawings(c: string): Record<string, string[]> {
  const r = (rows: string[]) => rows.map((row) => row.replaceAll("c", c));
  return {
    tall: r([".cc.", ".cc.", ".cc.", ".cc."]),
    diagA: r(["..cc", "..cc", "cc..", "cc.."]),
    wide: r(["....", "cccc", "cccc", "...."]),
    diagB: r(["cc..", "cc..", "..cc", "..cc"]),
    bit: r(["....", ".cc.", ".cc.", "...."]),
  };
}
const SPINS = [
  ["tall", "diagA", "wide", "diagB"],
  ["bit", "diagB", "bit", "diagA"],
  ["wide", "bit", "tall", "bit"],
];

function piece(i: number): Part {
  const h = (k: number) => hash2(i, k, 11);
  const n = 11 + Math.floor(h(0) * 4); // steps: the fall lasts 2.64..3.36 s
  const start = Math.floor(h(1) * 50); // in frames of 0.08 s
  const spin = SPINS[Math.floor(h(2) * SPINS.length)];
  const drift = h(3) < 0.5 ? -1 : 1;
  const keys: Key[] = [];
  const time = (frames: number) => +(((start + frames) % 50) * 0.08).toFixed(2);
  for (let s = 0; s <= n; s++) {
    const zig = (s % 4 < 2 ? s % 4 : 4 - (s % 4)) - 1; // -1 0 1 0 ...
    keys.push({
      t: time(s * 3),
      frame: spin[s % spin.length],
      at: [zig * 2 + drift * Math.round(s * 0.6), Math.round(-5 + (s * (H + 6)) / n)],
      ...(s === 0 ? { ease: "hold" as const } : {}),
    });
  }
  keys.push({ t: time(n * 3 + 1), frame: "none" });
  keys.sort((a, b) => a.t - b.t);
  return {
    name: `confetti-${i}`,
    at: [Math.round(4 + ((i * 37 + h(4) * 9) % 94)), 0],
    frames: drawings("OPL"[i % 3]),
    keys,
  };
}

const pieces = Array.from({ length: 34 }, (_, i) => piece(i));
const cast: Cast = {
  palette: base.palette,
  // a third of the confetti falls behind Clawd, the rest in front
  parts: [...pieces.filter((_, i) => i % 3 === 0), ...(base as unknown as Cast).parts, ...pieces.filter((_, i) => i % 3 !== 0)],
};

/** A faint even grid; a few dots swell and settle. */
function tone(x: number, y: number, t: number): number {
  const i = Math.floor(x / 4);
  const j = Math.floor(y / 4);
  return hash2(i, j, 7) < 0.1 ? 0.2 + 0.25 * twinkle(i, j, t / LOOP, 5, 2) : 0.2;
}

export default scene({
  width: W, height: H, loop: LOOP, fps: 12.5,
  bg: "#141414", ink: "#444444", dots: halftone(4),
  tone, cast,
});
