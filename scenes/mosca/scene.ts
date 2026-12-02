/**
 * maru the frog and a fly. One part with many drawings from
 * characters/maru.json, timed by keys; no background code at all.
 * The fly has no keys for its path: it buzzes with an `orbit` and comes in
 * with four `go` moves; maru hops for joy with a `jump` that bounces.
 */
import { scene, type Cast } from "tenten";
import cast from "./cast.json" with { type: "json" };

export default scene({ width: 160, height: 100, loop: 6, fps: 25, bg: "#1a1919", cast: cast as unknown as Cast });
