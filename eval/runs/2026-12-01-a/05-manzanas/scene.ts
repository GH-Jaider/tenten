/**
 * Picking apples. Daytime on light paper with dark dots: a tree drawn with
 * dots, Clawd with a basket. An apple shakes loose, he shuffles under it and
 * catches it in the basket, hops, walks back; a new apple grows.
 * Compare against docs/refs/clawd-canasta-claro.png.
 *
 * Clawd is drawn at 2 art pixels per block (the dots are one per art pixel,
 * half a block, as in the reference), so motion can go by half blocks.
 * The cast is built here in code because every motion is a per-frame
 * timeline (a fall under gravity, a walk) that is computed, not typed.
 */
import { halftone, hash2, noise2, orbit, scene, smoothstep, twinkle, type Cast, type Part, type Step } from "#tenten";

const W = 136;
const H = 104;
const LOOP = 6;
const FPS = 12.5;
const N = LOOP * FPS; // 75 frames
const TAU = 2 * Math.PI;

// ───────────────────────── timeline (frame numbers) ─────────────────────────
const SHAKE = 12; // the apple starts to wiggle
const DROP = 20; // it lets go
const CATCH = 31; // it reaches the basket rim
const WALK_IN = 18; // Clawd starts shuffling under it
const WALK_OUT = 52; // and back
const STEPS = 10; // art pixels walked, one per frame
const REST_X = 54;
const CLAWD_Y = 70;
const APPLE_X = 36;
const APPLE_Y = 40;

/** One drawing + nudge per frame → a cycle that lasts the whole loop. The
 *  half-frame phase keeps each sample in the middle of its step. */
function timeline(at: (f: number) => [string, number, number]): Part["cycle"] {
  const steps: Step[] = [];
  for (let f = 0; f < N; f++) {
    const [name, dx, dy] = at(f);
    steps.push([name, 1, dx, dy]);
  }
  return { period: LOOP, phase: 0.5 / N, steps };
}

/** Block drawing → art pixels (each block is 2×2). */
const x2 = (rows: string[]): string[] => rows.flatMap((r) => { const w = [...r].map((c) => c + c).join(""); return [w, w]; });

// ───────────────────────────────── Clawd ─────────────────────────────────
const BODY = x2([
  "BBBBBBBBBBBBBBBB", "BBBBBBBBBBBBBBBB", "BBBBBBBBBBBBBBBB", "BBBBBBBBBBBBBBBB",
  "BBBBBBBBBBBBBBBB", "BBBBBBBBBBBBBBBB", "BBBBBBBBBBBBBBBB", "BBBBBBBBBBBBBBBB",
  "BBBBBBBBBBBBBBBB", "BBBBBBBBBBBBBBBB", "BBBBBBBBBBBBBBBB", "BBBBBBBBBBBBBBBB",
  "BB..BB....BB..BB", "BB..BB....BB..BB",
]);
/** Legs shortened by `n` art pixels where `which(column)` says so. */
function legs(n: number, which: (col: number) => boolean): string[] {
  return BODY.map((row, y) => (y < BODY.length - n ? row : [...row].map((c, x) => (which(x) ? "." : c)).join("")));
}
const body = {
  stand: BODY,
  short: legs(1, () => true), // used with dy +1: a 1-pixel squash
  shorter: legs(2, () => true), // with dy +2
  stepA: legs(1, (x) => x < 4 || (x >= 20 && x < 24)),
  stepB: legs(1, (x) => (x >= 8 && x < 12) || x >= 28),
};

const walking = (f: number): number => (f >= WALK_IN && f < WALK_IN + STEPS ? -1 : f >= WALK_OUT && f < WALK_OUT + STEPS ? 1 : 0);
function clawdX(f: number): number {
  if (f < WALK_IN) return REST_X;
  if (f < WALK_IN + STEPS) return REST_X - (f - WALK_IN + 1);
  if (f < WALK_OUT) return REST_X - STEPS;
  if (f < WALK_OUT + STEPS) return REST_X - STEPS + (f - WALK_OUT + 1);
  return REST_X;
}
const HOP = [0, -2, -4, -5, -5, -4, -2, 0]; // after the catch
function clawdPose(f: number): [string, number, number] {
  const dx = clawdX(f) - REST_X;
  if (walking(f)) return [f % 4 < 2 ? "stepA" : "stepB", dx, f % 4 === 1 || f % 4 === 3 ? -1 : 0];
  if (f === CATCH + 1) return ["shorter", dx, 2]; // the apple lands: he gives
  if (f === CATCH + 2) return ["short", dx, 1];
  const h = f - (CATCH + 4);
  if (h >= 0 && h < HOP.length) return ["stand", dx, HOP[h]];
  if (h === HOP.length) return ["short", dx, 1]; // landing
  if (f === CATCH - 2 || f === CATCH - 1) return ["short", dx, 1]; // braces
  // breathing while idle
  const idle = f % 15;
  return idle >= 6 && idle < 9 ? ["short", dx, 1] : ["stand", dx, 0];
}

function eyes(f: number): [string, number, number] {
  if (f === 5 || f === 68) return ["shut", 0, 0];
  if (f >= SHAKE + 2 && f <= CATCH) return ["open", -1, -1]; // looks up at the tree
  if (f >= CATCH + 3 && f < CATCH + 15) return ["happy", 0, 0];
  return ["open", 0, 0];
}

/** The arm that holds the basket; the basket rides on it. */
function armLeft(f: number): [string, number, number] {
  if (f >= CATCH - 6 && f <= CATCH - 3) return ["arm", 0, -1]; // offers the basket
  if (f >= CATCH - 2 && f <= CATCH) return ["arm", 0, -2];
  if (f === CATCH + 1) return ["arm", 0, 2]; // the weight
  if (f === CATCH + 2) return ["arm", 0, 1];
  if (f === CATCH + 3) return ["arm", 0, -1];
  if (walking(f)) return ["arm", 0, f % 4 < 2 ? 0 : 1];
  return ["arm", 0, (f + 4) % 15 < 7 ? 0 : 1]; // idle swing
}
function armRight(f: number): [string, number, number] {
  const h = f - (CATCH + 3);
  if (h >= 0 && h < 14) return ["nub", 0, h < 2 ? -2 * (h + 1) : h > 11 ? -2 * (14 - h) : h % 4 < 2 ? -5 : -4]; // cheers
  if (walking(f)) return ["nub", 0, f % 4 < 2 ? 1 : 0];
  return ["nub", 0, 0];
}

// ───────────────────────────────── apples ─────────────────────────────────
const APPLE = {
  none: ["....", "....", "....", "...."],
  bud: ["....", ".aA.", ".aA.", "...."],
  mid: [".aA.", "aaAA", "aaAA", "...."],
  full: ["aaAA", "aaAA", "aaAA", "aaAA"],
};
/** The canopy sways by one art pixel; cast and tone share this. */
const swayAt = (t: number): number => Math.round(Math.sin((TAU * t) / LOOP));
const DROP_SWAY = swayAt(DROP / FPS);

/** The apple on its branch: wiggles, lets go, grows back. */
function appleOnTree(f: number): [string, number, number] {
  if (f >= DROP && f < 56) return ["none", 0, 0];
  if (f >= 56 && f < 61) return ["bud", 0, 0];
  if (f >= 61 && f < 67) return ["mid", 0, 0];
  if (f >= SHAKE) return ["full", [0, 1, 0, -1, -1, 0, 1, 0][f - SHAKE], f >= DROP - 2 ? 1 : 0];
  return ["full", 0, 0];
}
/** The same apple in the air. Falls 40 art pixels in 11 frames, accelerating,
 *  then sinks behind the front of the basket. */
function appleFalling(f: number): [string, number, number] {
  const k = f - DROP;
  if (k < 0 || f > CATCH + 2) return ["none", 0, 0];
  if (f <= CATCH) return ["full", DROP_SWAY, 1 + Math.round((39 * k * k) / 121)];
  return ["full", DROP_SWAY, f === CATCH + 1 ? 45 : 48];
}

const cast: Cast = {
  palette: {
    B: "#d28d6f", G: "#bd7a60", E: "#090200",
    H: "#e9b96c", M: "#c2924c", D: "#94652c",
    a: "#d1605e", A: "#8b3533",
  },
  parts: [
    // fruit that stays on the tree
    ...([[10, 22, 0], [25, 12, 0.02], [47, 27, -0.02], [20, 34, 0.01]] as const).map(([x, y, phase], i): Part => ({
      name: `fruit-${i}`, at: [x, y], frames: { full: APPLE.full },
      sway: [{ axis: "x", amp: 1, period: LOOP, phase }],
    })),
    { name: "apple-tree", at: [APPLE_X, APPLE_Y], frames: APPLE, cycle: timeline(appleOnTree), sway: [{ axis: "x", amp: 1, period: LOOP }] },

    { name: "clawd", at: [REST_X, CLAWD_Y], frames: body, cycle: timeline(clawdPose) },
    {
      name: "eyes", parent: "clawd", at: [6, 4],
      frames: {
        open: x2(["EE........EE", "EE........EE"]),
        shut: x2(["BB........BB", "EE........EE"]),
        happy: ["EEEE................EEEE", "EEEE................EEEE", "BBBB................BBBB", "BBBB................BBBB"],
      },
      cycle: timeline(eyes),
    },
    { name: "arm-right", parent: "clawd", at: [32, 12], frames: { nub: x2(["BB", "BB", "BB", "BB"]) }, cycle: timeline(armRight) },
    { name: "arm-left", parent: "clawd", at: [-8, 4], frames: { arm: x2(["BBBB", "BBBB", "BBBB", "BBBB"]) }, cycle: timeline(armLeft) },
    {
      // handle, rim and the inside with the apples already picked
      name: "basket-back", parent: "arm-left", at: [-6, 2],
      frames: { b: x2(["..H..H..", ".H....H.", "H......H", "H......H", "HDDDDDDH", "HDAaDaAH"]) },
    },
    { name: "apple-fall", at: [APPLE_X, APPLE_Y], frames: APPLE, cycle: timeline(appleFalling) },
    // the woven front, over the apple that drops in
    { name: "basket-front", parent: "arm-left", at: [-6, 14], frames: { f: x2(["MHMHMHMH", "HMHMHMHM", ".HMHMHM."]) } },
  ],
};

// ─────────────────────────────── background ───────────────────────────────
/** Canopy lobes: [cx, cy, r] in art pixels. */
const LOBES: [number, number, number][] = [[20, 24, 19], [38, 27, 15], [6, 30, 14], [28, 13, 12], [47, 33, 8]];
function canopy(x: number, y: number): number {
  let d = Infinity;
  for (const [cx, cy, r] of LOBES) d = Math.min(d, Math.hypot(x - cx, (y - cy) * 1.15) - r);
  return d; // negative inside
}
const horizon = (x: number): number => 69 - 13 * smoothstep(84, 140, x) + 1.5 * noise2(x / 9, 0, 4);

function cloud(x: number, y: number, cx: number, cy: number, rx: number, ry: number, seed: number): number {
  if (y > cy) return 0; // flat belly
  const d = Math.hypot((x - cx) / rx, (y - cy) / ry) + 0.35 * (noise2(x / 5, y / 3, seed) - 0.5);
  return d > 1 ? 0 : 0.13 + 0.12 * noise2(x / 4, y / 2, seed + 1);
}

function tone(x: number, y: number, t: number): number {
  const u = t / LOOP;
  const hz = horizon(x);
  // tree: bold rim, faint leafy inside
  const sx = swayAt(t);
  const d = canopy(x - sx, y);
  if (d < 0) {
    if (d > -1.6) return 0.8;
    const leaves = noise2((x - sx) / 3.2, y / 3.2, 9);
    return 0.12 + 0.3 * smoothstep(0.52, 0.7, leaves) + 0.12 * (twinkle(x, y, u, 12, 2) - 0.5);
  }
  // trunk, flaring at the foot
  if (y > 40 && y < hz + 4) {
    const half = 3.6 + 2.4 * smoothstep(60, 73, y) + 1.2 * smoothstep(48, 40, y);
    const dx = Math.abs(x - 17);
    if (dx < half) return dx > half - 1.3 ? 0.8 : 0.3 + 0.2 * noise2(x / 1.5, y / 5, 6);
  }
  if (y > hz) {
    // meadow: denser toward the viewer, a slow wave of wind, a few glints
    const depth = (y - hz) / (H - hz);
    let v = 0.1 + 0.42 * Math.pow(depth, 1.1);
    v += 0.07 * Math.sin(TAU * (x / 46 + y / 30 - u)) * smoothstep(0, 0.3, depth);
    if (hash2(Math.floor(x), Math.floor(y), 3) < 0.07) v += 0.3 * twinkle(x, y, u, 5, 2);
    if (depth < 0.12) v *= hash2(Math.floor(x), Math.floor(y), 8) < 0.55 ? 1 : 0; // the far edge thins out
    return v;
  }
  // sky: paper, and clouds that drift and come back
  const [c1] = orbit(u, 3);
  const [c2] = orbit(u + 0.3, 2);
  return Math.max(cloud(x + c1, y, 84, 30, 26, 13, 20), cloud(x + c1, y, 100, 36, 22, 9, 22), cloud(x + c2, y, 122, 10, 20, 8, 24), cloud(x + c2, y, 62, 9, 12, 5, 26));
}

export default scene({
  width: W, height: H, loop: LOOP, fps: FPS,
  bg: "#f3f2ee", ink: "#1a1a1a", dots: halftone(1),
  tone, cast,
});
