/**
 * Shared by the six screens of "La luciérnaga": the canvas, the cut between
 * a close-up and a wide shot, and the flare of dots that hides every cut.
 */
import { hash2, twinkle, type Tone } from "tenten";

export const WIDTH = 320;
export const HEIGHT = 180;
/** Where feet stand in the wide shot, and in the close-up. */
export const GROUND = 140;
export const GROUND_CLOSE = 152;
/** Each screen opens on a close-up of its star and cuts to the wide shot here. */
export const CUT = 4.4;

/** Dots swell and shrink around a cut so the change of shot hides behind them:
 *  out of the start, over each cut in `mids`, into the end. */
export function flare(t: number, loop: number, mids: number[] = [CUT]): number {
  let v = t < 0.2 ? 1 - t / 0.2 : t > loop - 0.28 ? (t - (loop - 0.28)) / 0.28 : 0;
  for (const m of mids) {
    const d = t - m;
    if (d > -0.16 && d < 0.2) v = Math.max(v, d < 0 ? 1 + d / 0.16 : 1 - d / 0.2);
  }
  return v;
}

/** The wide background seen twice as close before the cut, as it is after,
 *  with the flare on top. The close-up's ground line lands on the wide one. */
export function shots(wide: Tone, loop: number, cx = 160, k = 2): Tone {
  return (x, y, t) => Math.max(t < CUT ? wide(cx + (x - cx) / k, GROUND + (y - GROUND_CLOSE) / k, t) : wide(x, y, t), flare(t, loop));
}

/** A few dots that twinkle. */
export function stars(x: number, y: number, u: number, seed = 5, cell = 4): number {
  return hash2(Math.floor(x / cell), Math.floor(y / cell), seed) < 0.05 ? 0.15 + 0.35 * twinkle(x, y, u, 7, 4) : 0;
}
