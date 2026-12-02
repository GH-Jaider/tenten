/**
 * La luciérnaga, 1 of 6. maru sleeps on her lily pad; a firefly passes, she
 * opens one eye, shoots her tongue and misses. Cut to the wide shot: she
 * hops off after it.
 */
import { scene, TERMINAL, type Cast } from "tenten";
import { HEIGHT, shots, WIDTH } from "../common.ts";
import { pond } from "../pond.ts";
import cast from "./cast.json" with { type: "json" };

const LOOP = 8;
export default scene({
  width: WIDTH, height: HEIGHT, loop: LOOP, fps: 25,
  bg: "#16171a", dots: { ...TERMINAL, pitch: [2, 3] },
  tone: shots((x, y, t) => pond(x, y, t, LOOP), LOOP), cast: cast as unknown as Cast,
});
