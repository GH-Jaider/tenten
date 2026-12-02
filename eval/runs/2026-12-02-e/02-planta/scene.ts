/** Clawd waters a potted plant; it grows a new leaf. No background. */
import { scene, type Cast } from "tenten";
import cast from "./cast.json" with { type: "json" };

export default scene({ width: 220, height: 116, loop: 6, fps: 25, bg: "#1a1919", cast: cast as unknown as Cast });
