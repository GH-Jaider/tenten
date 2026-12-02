/**
 * La luciérnaga, 6 of 6. Back at the pond the rain stops, the firefly comes
 * back with a hundred more, and all five jump together under the title.
 */
import { scene, TERMINAL, type Cast } from "tenten";
import { flare, HEIGHT, WIDTH } from "../common.ts";
import { pond } from "../pond.ts";
import cast from "./cast.json" with { type: "json" };

const LOOP = 7;
const JUMP = 3.4;
function tone(x: number, y: number, t: number): number {
  const since = t - JUMP;
  const cheer = since > 0 && since < 0.5 ? 0.45 * (1 - since / 0.5) : 0;
  return Math.max(pond(x, y, t, LOOP, true), y > 154 ? 0 : cheer, flare(t, LOOP, []));
}
export default scene({
  width: WIDTH, height: HEIGHT, loop: LOOP, fps: 25,
  bg: "#16171a", dots: { ...TERMINAL, pitch: [2, 3] },
  tone, cast: cast as unknown as Cast,
});
