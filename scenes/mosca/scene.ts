/**
 * maru the frog and a fly. One part with many drawings from
 * characters/maru.json, timed by keys; no background code at all.
 */
import { scene, type Cast } from "#tenten";
import cast from "./cast.json" with { type: "json" };

export default scene({ width: 64, height: 40, loop: 6, fps: 12.5, bg: "#1a1919", cast: cast as unknown as Cast });
