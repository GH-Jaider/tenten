import { scene, halftone, twinkle, type Cast } from "#tenten";
import cast from "./cast.json" with { type: "json" };

const LOOP = 4;

export default scene({
  width: 208,
  height: 156,
  loop: LOOP,
  fps: 25,
  cast: cast as unknown as Cast,
  bg: "#151515",
  ink: "#5a5a5a",
  dots: { ...halftone(8), size: 0.5 },
  // a faint, sparse grid; a few dots swell now and then
  tone: (x, y, t) => {
    const k = twinkle(x / 8, y / 8, t / LOOP, 3, 2);
    return 0.2 + 0.2 * k * k * k;
  },
});
