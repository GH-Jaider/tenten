/**
 * The tone field → dots, in one fixed step.
 *
 * A tone is a function of art-pixel position and time returning luminance in
 * [0, 1]. It is sampled on a grid of dots and becomes dot SIZE (stepped,
 * never faded). The grid is a style choice:
 *
 *   TERMINAL       dots 1 art pixel apart across and 1.5 down, as measured on
 *                  the lake reference. Closer side to side than top to bottom,
 *                  so bright areas fuse into horizontal bars. Four interleaved
 *                  kinds of point switch on at different tones, which gives
 *                  the woven texture.
 *   halftone(p)    a plain square grid, p art pixels apart; every point alike.
 */
import { INK_LEVELS, type Frame } from "./frame.ts";
import { hash2 } from "./rand.ts";

/** (x, y) in art pixels, t in seconds → luminance 0..1. */
export type Tone = (x: number, y: number, t: number) => number;

export interface DotStyle {
  /** Distance between dots in art pixels: [across, down]. */
  pitch: [number, number];
  /** Default "round". */
  shape?: "round" | "square";
  /** How uneven the texture is (0 = perfectly regular). */
  grain?: number;
  /** Shrinks every dot (default 1): 0.6 gives a faint grid. */
  size?: number;
  /** Interleave four kinds of point (the terminal look). */
  weave?: boolean;
}

export const TERMINAL: DotStyle = { pitch: [1, 1.5], weave: true, grain: 0.28 };
export const halftone = (pitch: number, shape: "round" | "square" = "round"): DotStyle => ({ pitch: [pitch, pitch], shape });

/** Dot radii, as a fraction of the horizontal pitch. */
const WOVEN_RADII = [0, 0.22, 0.34, 0.46, 0.58];
const EVEN_RADII = [0, 0.12, 0.22, 0.32, 0.42, 0.5];
/** [tone where it appears, tone where it is full size, largest radius index] */
const WOVEN: [number, number, number][] = [
  [0.08, 0.72, 4], // even col, even row: the main points
  [0.38, 0.86, 4], // odd col, even row: fill the bar
  [0.5, 1.0, 3], // even col, odd row
  [0.62, 1.08, 2], // odd col, odd row
];
const EVEN: [number, number, number] = [0, 1, 5];

export function drawDots(frame: Frame, tone: Tone, t: number, scale: number, style: DotStyle = TERMINAL, seed = 0): void {
  const { width, height, pixels } = frame;
  const [px, py] = style.pitch;
  const cols = Math.ceil(width / scale / px);
  const rows = Math.ceil(height / scale / py);
  const top = INK_LEVELS - 1;
  const radii = style.weave ? WOVEN_RADII : EVEN_RADII;
  const grain = style.grain ?? 0;
  const square = style.shape === "square";
  for (let j = 0; j < rows; j++) {
    const ay = (j + 0.5) * py;
    for (let i = 0; i < cols; i++) {
      const ax = (i + 0.5) * px;
      const kind = style.weave ? WOVEN[(i & 1) + 2 * (j & 1)] : EVEN;
      const v = tone(ax, ay, t);
      if (!(v > 0)) continue;
      const g = grain ? v + (hash2(i, j, seed) - 0.5) * grain * Math.min(1, v * 4) : v;
      const u = (g - kind[0]) / (kind[1] - kind[0]);
      if (u <= 0) continue;
      const level = Math.min(kind[2], Math.round(Math.min(1, u) * kind[2]));
      if (level === 0) continue;
      const r = radii[level] * px * scale * (style.size ?? 1);
      const cx = ax * scale;
      const cy = ay * scale;
      if (square) {
        const x0 = Math.max(0, Math.round(cx - r));
        const x1 = Math.min(width, Math.max(Math.round(cx - r) + 1, Math.round(cx + r)));
        const y0 = Math.max(0, Math.round(cy - r));
        const y1 = Math.min(height, Math.max(Math.round(cy - r) + 1, Math.round(cy + r)));
        for (let y = y0; y < y1; y++) pixels.fill(top, y * width + x0, y * width + x1);
        continue;
      }
      const x0 = Math.max(0, Math.floor(cx - r - 0.5));
      const x1 = Math.min(width - 1, Math.ceil(cx + r + 0.5));
      const y0 = Math.max(0, Math.floor(cy - r - 0.5));
      const y1 = Math.min(height - 1, Math.ceil(cy + r + 0.5));
      for (let y = y0; y <= y1; y++) {
        const dy = y + 0.5 - cy;
        for (let x = x0; x <= x1; x++) {
          const dx = x + 0.5 - cx;
          const cov = r - Math.sqrt(dx * dx + dy * dy) + 0.5;
          if (cov <= 0) continue;
          const ink = cov >= 1 ? top : Math.round(cov * top);
          const o = y * width + x;
          if (ink > pixels[o]) pixels[o] = ink;
        }
      }
    }
  }
}
