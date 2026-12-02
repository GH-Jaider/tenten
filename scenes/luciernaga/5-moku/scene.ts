/**
 * La luciérnaga, 5 of 6. Up in the sky moku, shy, flattens into a fog to
 * hide; the firefly lands on her and she puffs up, happy. Wide shot: the
 * four look up from the ground, piyo cheeps too loud, moku takes fright,
 * thunders and rains on everybody.
 */
import { halftone, orbit, scene, smoothstep, type Cast } from "tenten";
import { CUT, flare, GROUND, HEIGHT, stars, WIDTH } from "../common.ts";
import cast from "./cast.json" with { type: "json" };

const LOOP = 8;
const THUNDER = 5.72;
/** A cloud of dots: faint inside, bold at the rim. */
function blob(x: number, y: number, cx: number, cy: number, rx: number, ry: number): number {
  const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
  return d > 1 ? 0 : 0.2 + 0.3 * smoothstep(0.55, 0.95, d);
}
function sky(x: number, y: number, t: number): number {
  const u = t / LOOP;
  const [dx] = orbit(u, 8);
  const clouds = Math.max(blob(x + dx, y, 52, 44, 40, 12), blob(x + dx, y, 86, 54, 30, 10), blob(x - dx, y, 262, 84, 44, 12), blob(x - dx, y, 232, 76, 26, 9), blob(x + dx, y, 300, 22, 30, 9));
  return clouds || stars(x, y, u);
}
function tone(x: number, y: number, t: number): number {
  const flash = t > THUNDER && t < THUNDER + 0.24 ? 0.7 * (1 - (t - THUNDER) / 0.24) : 0;
  // the close-up stays up in the sky; the wide shot shows the ground too
  const v = t < CUT ? sky(160 + (x - 160) / 2, 30 + (y - 60) / 2, t) : y > GROUND ? 0.3 : sky(x, y, t);
  return Math.max(v, flash, flare(t, LOOP));
}
export default scene({
  width: WIDTH, height: HEIGHT, loop: LOOP, fps: 25,
  bg: "#14161b", ink: "#8891a3", dots: halftone(4),
  tone, cast: cast as unknown as Cast,
});
