/** Deterministic randomness. Nothing in the core calls Math.random(). */

/** Hash of an integer lattice point, in [0, 1). */
export function hash2(x: number, y: number, seed = 0): number {
  let h = (seed ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ ((x + 0x7f4a7c15) >>> 0), 0x85ebca6b) >>> 0;
  h = Math.imul((h ^ (h >>> 13) ^ ((y + 0x165667b1) >>> 0)) >>> 0, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export const clamp = (v: number, lo = 0, hi = 1): number => (v < lo ? lo : v > hi ? hi : v);

/** 0 at `a`, 1 at `b`, smooth in between. `a > b` gives the falling edge. */
export function smoothstep(a: number, b: number, v: number): number {
  const u = clamp((v - a) / (b - a));
  return u * u * (3 - 2 * u);
}

/** Smooth value noise in [0, 1). Feature size is 1 unit: divide x and y by
 *  the size you want (different divisors give streaks). */
export function noise2(x: number, y: number, seed = 0): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

/** A point going once around a circle per loop: add it to noise coordinates
 *  to make a texture drift and come back exactly where it started.
 *  `u` is loop progress in [0, 1). */
export function orbit(u: number, radius: number, turns = 1): [number, number] {
  const a = 2 * Math.PI * turns * u;
  return [radius * Math.cos(a), radius * Math.sin(a)];
}

/** Per-point blinking in [0, 1] that loops: every lattice point gets its own
 *  phase and its own whole number of cycles per loop (1..maxCycles). */
export function twinkle(x: number, y: number, u: number, seed = 0, maxCycles = 3): number {
  const ix = Math.round(x * 2);
  const iy = Math.round(y * 2);
  const k = 1 + Math.floor(hash2(ix, iy, seed) * maxCycles);
  const phase = hash2(ix, iy, seed + 1);
  return 0.5 + 0.5 * Math.sin(2 * Math.PI * (k * u + phase));
}
