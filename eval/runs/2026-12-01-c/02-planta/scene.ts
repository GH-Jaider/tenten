/**
 * Clawd waters a small potted plant; drops fall and a new leaf grows.
 * Hand-drawn parts live in cast.json; the water drops are computed here
 * (same keys, staggered) from the can's spout anchor.
 */
import { scene, locate, type Cast, type Part } from "#tenten";
import base from "./cast.json" with { type: "json" };

const LOOP = 6;
const cast = base as unknown as Cast;
const where = locate(cast, LOOP);

// The can is fully tilted and still between these moments (see can keys).
const POUR_FROM = 1.6;
const POUR_TO = 3.2;
const spout = where("can.spout", 2);
const fall = where("pot", 2).y - spout.y - 2;
const DX = [0, -1, 1, 0, 1, -1, 0];

const drops: Part[] = [];
for (let i = 0, t = POUR_FROM; t < POUR_TO - 0.32; i++, t = +(t + 0.08).toFixed(2)) {
  drops.push({
    name: `drop-${i}`,
    at: [spout.x + DX[i % DX.length], spout.y],
    frames: { drop: ["W", "W"] },
    keys: [
      { t, frame: "drop", at: [0, 0], ease: "hold" },
      { t: +(t + 0.32).toFixed(2), frame: "none", at: [0, fall], ease: "in" },
    ],
  });
}

const full: Cast = { palette: cast.palette, parts: [...cast.parts, ...drops] };

export default scene({ width: 58, height: 30, loop: LOOP, fps: 12.5, bg: "#1a1919", cast: full });
