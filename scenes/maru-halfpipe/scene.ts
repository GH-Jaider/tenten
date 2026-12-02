/**
 * maru the frog on a skateboard in a half-pipe. The ride is the same
 * pendulum as scenes/halfpipe (slow at the top, fast across the floor, a full
 * spin in the air at each end, a quarter at a time with `turn` keys), fitted
 * to maru's wide, flat box: the wheels stay on the pipe. He crouches at the
 * bottom of each curve, spots a fly while rolling, snaps it with his tongue
 * at the top of the left air, chews it across the floor and throws his arms
 * out on the next spin. Dust from the board; the dots light up under him.
 *
 * Everything drawn and timed is data in cast.json.
 */
import { halftone, hash2, locate, scene, smoothstep, twinkle, type Cast } from "tenten";
import data from "./cast.json" with { type: "json" };

const cast = data as unknown as Cast;
const LOOP = 4;
const LEFT = 16;
const RIGHT = 176;
const FLOOR = 150;
const DECK = 58;
const R = 36;
const where = locate(cast, LOOP);

/** Is this point inside the pipe (the empty part)? */
function hollow(x: number, y: number): boolean {
  if (x < LEFT || x > RIGHT || y > FLOOR) return false;
  if (y > FLOOR - R && x < LEFT + R) return Math.hypot(x - LEFT - R, y - FLOOR + R) < R;
  if (y > FLOOR - R && x > RIGHT - R) return Math.hypot(x - RIGHT + R, y - FLOOR + R) < R;
  return true;
}

function tone(x: number, y: number, t: number): number {
  if (y < DECK || hollow(x, y)) return 0;
  const me = where("skater", t);
  const near = Math.hypot(x - me.x - me.w / 2, y - me.y - me.h / 2);
  const glow = 0.6 * smoothstep(34, 16, near); // the pipe lights up under him
  if (y < DECK + 6) return 0.7; // the lip of each deck
  const lively = hash2(Math.floor(x / 2), Math.floor(y / 2), 5) < 0.03;
  return 0.2 + glow + (lively ? 0.3 * twinkle(x, y, t / LOOP, 7, 2) : 0);
}

export default scene({
  width: 192, height: 176, loop: LOOP, fps: 25,
  bg: "#141414", ink: "#d0d0d0", dots: halftone(2, "square"),
  tone, cast,
});
