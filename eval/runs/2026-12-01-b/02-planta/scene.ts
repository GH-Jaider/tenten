/**
 * Clawd waters a potted plant; drops fall from the spout and a new leaf grows.
 * Hand-drawn parts live in cast.json; the drops are computed here.
 */
import { scene, locate, type Cast, type Part } from "#tenten";
import base from "./cast.json" with { type: "json" };

const LOOP = 8;
const cast0 = base as unknown as Cast;

// Spout tip while pouring: the tilted can's drawing ends at column 11, row 7.
const can = locate(cast0, LOOP)("can", 3);
const tip: [number, number] = [can.x + 11, can.y + 8];

const drops: Part[] = [];
for (let i = 0; i < 11; i++) {
  const t0 = 1.92 + 0.24 * i;
  drops.push({
    name: `drop-${i}`,
    at: tip,
    frames: { drop: ["W", "W"] },
    keys: [
      { t: 0, frame: "none" },
      { t: t0, frame: "drop", at: [0, 0], ease: "hold" },
      { t: t0 + 0.4, at: [0, 4], ease: "in" },
      { t: t0 + 0.42, frame: "none" },
    ],
  });
}

// Drops go just before the pot so they vanish into it.
const potAt = cast0.parts.findIndex((p) => p.name === "pot");
const cast: Cast = {
  palette: cast0.palette,
  parts: [...cast0.parts.slice(0, potAt), ...drops, ...cast0.parts.slice(potAt)],
};

export default scene({ width: 66, height: 30, loop: LOOP, fps: 12.5, bg: "#1a1919", cast });
