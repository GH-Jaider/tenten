/** The pond at night, for the first and the last screen. */
import { noise2, orbit, smoothstep, twinkle } from "tenten";
import { GROUND } from "./common.ts";

/** `shallow` leaves the bottom of the canvas clear, for a row of names. */
export function pond(x: number, y: number, t: number, loop: number, shallow = false): number {
  if (shallow && y > GROUND + 14) return 0;
  const u = t / loop;
  if (Math.hypot(x - 254, y - 40) < 21) return 0.95; // the moon
  if (y < GROUND - 2) return Math.hypot(x - 254, y - 40) < 30 ? 0.16 : 0;
  const [ox, oy] = orbit(u, 0.9);
  const glint = 0.62 * noise2(x / 16 + ox, y / 3.2 + oy, 5) + 0.38 * twinkle(x / 2, y / 2, u, 31);
  // the moon's path on the water is brighter
  const path = Math.abs(x - 254) < 26 ? 0.25 : 0;
  return (0.6 + path) * smoothstep(0.4, 0.68, glint) * smoothstep(GROUND - 2, GROUND + 8, y);
}
