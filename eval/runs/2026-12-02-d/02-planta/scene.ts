/**
 * Clawd waters a small potted plant; drops fall and a new leaf grows.
 * No background. Everything drawn and timed lives in cast.json.
 */
import { scene, type Cast } from "#tenten";
import cast from "./cast.json" with { type: "json" };

export default scene({ width: 168, height: 84, loop: 6, fps: 25, bg: "#1a1919", cast: cast as unknown as Cast });
