/**
 * `tenten trace`: turn a picture of pixel art into drawing rows. You say
 * where the grid is; it samples the middle of each cell and groups the
 * colors into a palette. The most common color becomes transparent.
 */
import { readFileSync } from "node:fs";
import { decodePng } from "./png.ts";

export interface TraceOpts {
  /** Top-left corner of the first cell and the cell size, in image pixels. */
  x: number;
  y: number;
  pitchX: number;
  pitchY: number;
  cols: number;
  rows: number;
  /** How different two colors must be to count as two (default 40). */
  tolerance?: number;
}

const KEYS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

export function trace(file: string, o: TraceOpts): { palette: Record<string, string>; rows: string[] } {
  const img = decodePng(readFileSync(file));
  const right = o.x + o.cols * o.pitchX;
  const bottom = o.y + o.rows * o.pitchY;
  if (o.x < 0 || o.y < 0 || right > img.width + 1 || bottom > img.height + 1) {
    throw new Error(`trace: the grid reaches ${Math.round(right)}×${Math.round(bottom)} but the image is ${img.width}×${img.height}. Check --grid and --size`);
  }
  const tol = o.tolerance ?? 40;
  const colors: { c: number[]; n: number }[] = [];
  const cells: number[][] = [];
  for (let r = 0; r < o.rows; r++) {
    const line: number[] = [];
    for (let c = 0; c < o.cols; c++) {
      // average a small patch around the middle of the cell
      const cx = Math.round(o.x + (c + 0.5) * o.pitchX);
      const cy = Math.round(o.y + (r + 0.5) * o.pitchY);
      const sum = [0, 0, 0];
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const px = Math.min(img.width - 1, Math.max(0, cx + dx));
          const py = Math.min(img.height - 1, Math.max(0, cy + dy));
          for (let k = 0; k < 3; k++) sum[k] += img.rgba[(py * img.width + px) * 4 + k];
          n++;
        }
      }
      const p = sum.map((v) => v / n);
      let best = -1;
      let dist = Infinity;
      colors.forEach((q, i) => {
        const d = Math.abs(q.c[0] - p[0]) + Math.abs(q.c[1] - p[1]) + Math.abs(q.c[2] - p[2]);
        if (d < dist) [dist, best] = [d, i];
      });
      if (dist > tol) {
        colors.push({ c: p, n: 1 });
        best = colors.length - 1;
      } else colors[best].n++;
      line.push(best);
    }
    cells.push(line);
  }
  if (colors.length - 1 > KEYS.length) throw new Error(`trace: ${colors.length} colors found, too many for a palette. Raise --tolerance (now ${tol}) or check the grid`);
  const background = colors.indexOf(colors.reduce((a, b) => (b.n > a.n ? b : a)));
  const keyOf = new Map<number, string>([[background, "."]]);
  const palette: Record<string, string> = {};
  colors.forEach((q, i) => {
    if (i === background) return;
    const key = KEYS[keyOf.size - 1];
    keyOf.set(i, key);
    palette[key] = "#" + q.c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  });
  return { palette, rows: cells.map((line) => line.map((i) => keyOf.get(i)!).join("")) };
}
