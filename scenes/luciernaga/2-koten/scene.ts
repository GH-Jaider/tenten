/**
 * La luciérnaga, 2 of 6. koten sits, very proud; the firefly touches her
 * nose and she drops dead on her back, then opens one eye to see who is
 * watching. Wide shot: maru hops in and stares; koten gets up as if nothing
 * had happened and runs ahead.
 */
import { halftone, scene, twinkle, type Cast } from "tenten";
import { GROUND, HEIGHT, shots, stars, WIDTH } from "../common.ts";
import cast from "./cast.json" with { type: "json" };

const LOOP = 8;
/** A meadow at dusk: two low hills drawn with dots, a ground of square dots. */
function meadow(x: number, y: number, t: number): number {
  const u = t / LOOP;
  if (y > GROUND) return 0.3 + 0.25 * twinkle(x, y, u, 2, 3);
  const far = GROUND - 30 - 12 * Math.sin(x / 46 + 1);
  const near = GROUND - 12 - 9 * Math.sin(x / 31 + 4);
  if (y > near) return 0.4;
  if (y > far) return 0.2;
  return stars(x, y, u);
}
export default scene({
  width: WIDTH, height: HEIGHT, loop: LOOP, fps: 25,
  bg: "#17181c", ink: "#7f8794", dots: halftone(4, "square"),
  tone: shots(meadow, LOOP), cast: cast as unknown as Cast,
});
