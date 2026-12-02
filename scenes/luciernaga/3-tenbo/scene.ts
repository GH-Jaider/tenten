/**
 * La luciérnaga, 3 of 6, on light paper. Only tenbo's neck shows above the
 * tall grass, a periscope following the firefly round and round; it spits
 * and misses. Wide shot: koten and maru arrive and the three go on.
 * The grass is a part drawn in front of them, so legs disappear into it.
 */
import { halftone, orbit, scene, type Cast } from "tenten";
import { GROUND, HEIGHT, shots, WIDTH } from "../common.ts";
import cast from "./cast.json" with { type: "json" };

const LOOP = 8;
const cloud = (x: number, y: number, cx: number, cy: number, rx: number, ry: number): number => (Math.hypot((x - cx) / rx, (y - cy) / ry) < 1 ? 0.22 : 0);
function field(x: number, y: number, t: number): number {
  if (y > GROUND) return 0.5;
  if (y > GROUND - 22) return 0.25; // grass far away
  const [dx] = orbit(t / LOOP, 6);
  const ring = Math.abs(Math.hypot(x - 62, y - 38) - 15); // the sun, an outline
  if (ring < 2) return 0.7;
  return Math.max(cloud(x + dx, y, 150, 30, 34, 9), cloud(x + dx, y, 176, 38, 26, 7), cloud(x - dx, y, 268, 56, 30, 8));
}
export default scene({
  width: WIDTH, height: HEIGHT, loop: LOOP, fps: 25,
  bg: "#f3f2ee", ink: "#1a1a1a", dots: halftone(3),
  tone: shots(field, LOOP), cast: cast as unknown as Cast,
});
