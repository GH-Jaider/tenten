/**
 * Clawd reading between two piles of books. No background at all: a scene
 * can be just its cast. Compare against docs/refs/clawd-libros.png.
 */
import { scene, type Cast } from "tenten";
import cast from "./cast.json" with { type: "json" };

export default scene({ width: 198, height: 90, loop: 6, fps: 25, bg: "#1a1919", cast: cast as unknown as Cast });
