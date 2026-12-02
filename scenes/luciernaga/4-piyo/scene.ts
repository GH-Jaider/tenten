/**
 * La luciérnaga, 4 of 6. piyo pecks grains at dawn; the firefly lands in
 * front of him, he takes it for a grain that flies and dashes after it.
 * Wide shot: he comes tearing back the other way and crashes into the
 * three who were following; everybody shakes, then they all run on.
 */
import { halftone, scene, twinkle, type Cast } from "tenten";
import { GROUND, HEIGHT, shots, stars, WIDTH } from "../common.ts";
import cast from "./cast.json" with { type: "json" };

const LOOP = 8;
/** Sunrise: rings of dots, bigger towards a sun still under the horizon. */
function dawn(x: number, y: number, t: number): number {
  const u = t / LOOP;
  if (y > GROUND) return 0.3 + 0.2 * twinkle(x, y, u, 2, 3);
  const d = Math.hypot(x - 236, (y - GROUND) * 1.15);
  if (d < 26) return 0.9;
  if (d < 46) return 0.6;
  if (d < 70) return 0.4;
  if (d < 100) return 0.2;
  return x < 150 ? stars(x, y, u) : 0;
}
export default scene({
  width: WIDTH, height: HEIGHT, loop: LOOP, fps: 25,
  bg: "#1c1917", ink: "#c79b78", dots: halftone(4),
  tone: shots(dawn, LOOP), cast: cast as unknown as Cast,
});
