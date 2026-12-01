/**
 * Clawd waters a small potted plant; drops fall and the plant grows a leaf.
 * No background. Compare against docs/refs/clawd-libros.png.
 *
 * The cast is built in code: the can is one shape turned to several angles,
 * the drops are a small simulation baked into one drawing per frame, and all
 * the timing lives in one place (functions of time, sampled once per frame).
 */
import { scene, hash2, type Cast, type Part, type Step } from "#tenten";

const W = 66;
const H = 32;
const LOOP = 6;
const FPS = 12.5;
const N = LOOP * FPS; // 75 frames

const CLAWD: [number, number] = [14, 14];
const PLANT: [number, number] = [47, 15]; // 13 x 9, stem in column 6
const POT: [number, number] = [49, 24];

// ---------------------------------------------------------------- helpers

/** Linear keys [time, value] → value at t. */
function keys(t: number, ks: [number, number][]): number {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) {
    if (t <= ks[i][0]) {
      const [t0, v0] = ks[i - 1];
      const [t1, v1] = ks[i];
      const u = (t - t0) / (t1 - t0);
      const e = u * u * (3 - 2 * u);
      return v0 + (v1 - v0) * e;
    }
  }
  return ks[ks.length - 1][1];
}

/** One step per frame of the loop (equal neighbours merged). The half-frame
 *  phase keeps the sampling away from step edges. */
function track(fn: (t: number, i: number) => [string, number, number]): Part["cycle"] {
  const steps: Step[] = [];
  for (let i = 0; i < N; i++) {
    const [f, dx, dy] = fn(i / FPS, i);
    const last = steps[steps.length - 1];
    if (last && last[0] === f && last[2] === dx && last[3] === dy) last[1]++;
    else steps.push([f, 1, dx, dy]);
  }
  return { period: LOOP, phase: 0.5 / N, steps };
}

const blank = (w: number, h: number): string[][] => Array.from({ length: h }, () => Array<string>(w).fill("."));
const rows = (g: string[][]): string[] => g.map((r) => r.join(""));

// ----------------------------------------------------------------- timing

const POUR_ON = 1.7;
const POUR_OFF = 3.5;

/** How far the arm (and the can) is raised, in pixels. */
const lift = (t: number) => Math.round(keys(t, [[0.5, 0], [1.3, 8], [3.9, 8], [4.7, 0]]));
/** Tilt of the can in 5° steps. */
const tilt = (t: number) => Math.round(keys(t, [[1.0, 0], [1.6, 30], [3.6, 30], [4.2, 0]]) / 5) * 5;
/** Clawd leans in while pouring, and hops when the leaf is out. */
const lean = (t: number) => (t >= 1.2 && t < 4.3 ? 1 : 0);
const HOP: Record<number, number> = { 60: -1, 61: -2, 62: -2, 63: -1, 65: -1, 66: -2, 67: -1 };
/** Arm breathing while idle. */
const breathe = (t: number, i: number) => (lift(t) === 0 && Math.floor(i / 6) % 2 === 1 ? -1 : 0);

// -------------------------------------------------------------------- can

/** Can in its own coordinates: (0,0) is the hand. Turned clockwise by `deg`. */
const CAN_BOX = { x0: -3, y0: -10, w: 22, h: 22 };
function canPixel(lx: number, ly: number): string {
  const seg = (ax: number, ay: number, bx: number, by: number) => {
    const vx = bx - ax, vy = by - ay;
    const u = Math.max(0, Math.min(1, ((lx - ax) * vx + (ly - ay) * vy) / (vx * vx + vy * vy)));
    return Math.hypot(lx - ax - u * vx, ly - ay - u * vy);
  };
  if (seg(12.2, -5.6, 14.6, -3.4) < 0.85) return "O"; // rose
  if (lx >= 1 && lx <= 9 && ly >= -3 && ly <= 4) return ly < -2 ? "O" : "N"; // body, darker rim
  if (seg(9, 2.5, 13.2, -4.3) < 0.85) return "N"; // spout
  // handle arching over the top
  const d = Math.hypot(lx - 4, ly + 3);
  if (ly < -3 && d > 2.2 && d < 3.5) return "O";
  return ".";
}
function turn(x: number, y: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
}
function canFrame(deg: number): string[] {
  const g = blank(CAN_BOX.w, CAN_BOX.h);
  for (let r = 0; r < CAN_BOX.h; r++) {
    for (let c = 0; c < CAN_BOX.w; c++) {
      const [lx, ly] = turn(c + CAN_BOX.x0 + 0.5, r + CAN_BOX.y0 + 0.5, -deg);
      g[r][c] = canPixel(lx, ly);
    }
  }
  return rows(g);
}
const HAND: [number, number] = [17, 8]; // relative to Clawd
const canFrames: Record<string, string[]> = {};
for (let d = 0; d <= 30; d += 5) canFrames[`a${d}`] = canFrame(d);

// ------------------------------------------------------------------ plant

const STEM = [
  ".............",
  ".............",
  ".............",
  ".............",
  ".............",
];
const LEAVES: Record<string, string[]> = {
  droop: ["......D......", "......DLL....", "...LLLD..LL..", "..LL..D...L.."],
  mid1: ["......D......", "...LLLDLLL...", "..LL..D..LL..", "......D......"],
  mid2: ["......DLLLL..", ".LLLLLD...L..", ".L....D......", "......D......"],
};
const PERK_A = [
  ".............",
  ".............",
  ".............",
  "..........LL.",
  ".LL.....LLLL.",
  ".LLLL.DLLL...",
  "...LLLD......",
  "......D......",
  "......D......",
];
const PERK_B = [
  ".............",
  ".............",
  ".............",
  "...........L.",
  "..L.....LLLL.",
  ".LLLL.DLLLL..",
  "...LLLD......",
  "......D......",
  "......D......",
];
/** The new leaf, pixel by pixel, in the order it comes out. */
const SPROUT: [number, number, string][][] = [
  [],
  [[6, 4, "F"]],
  [[6, 4, "D"], [6, 3, "F"]],
  [[6, 4, "D"], [6, 3, "D"], [6, 2, "F"]],
  [[6, 4, "D"], [6, 3, "D"], [6, 2, "F"], [5, 2, "F"]],
  [[6, 4, "D"], [6, 3, "D"], [6, 2, "F"], [5, 2, "F"], [4, 2, "F"]],
  [[6, 4, "D"], [6, 3, "D"], [6, 2, "F"], [5, 2, "F"], [4, 2, "F"], [4, 1, "F"]],
  [[6, 4, "D"], [6, 3, "D"], [6, 2, "F"], [5, 2, "F"], [4, 2, "F"], [3, 2, "F"], [4, 1, "F"]],
  [[6, 4, "D"], [6, 3, "D"], [6, 2, "F"], [5, 2, "F"], [4, 2, "F"], [3, 2, "F"], [4, 1, "F"], [3, 1, "F"]],
  // overshoot: the tip flicks up
  [[6, 4, "D"], [6, 3, "D"], [6, 2, "F"], [5, 2, "F"], [4, 2, "F"], [4, 1, "F"], [3, 1, "F"], [3, 0, "F"]],
];
const FULL = 8;
const plantFrames: Record<string, string[]> = {};
for (const [k, v] of Object.entries(LEAVES)) plantFrames[k] = [...STEM, ...v];
for (const [k, base] of [["A", PERK_A], ["B", PERK_B]] as const) {
  SPROUT.forEach((px, n) => {
    const g = base.map((r) => r.split(""));
    for (const [x, y, ch] of px) g[y][x] = ch;
    plantFrames[`${k}${n}`] = rows(g);
  });
}
function plantAt(t: number, i: number): string {
  if (t < 1.95) return "droop";
  if (t < 2.15) return "mid1";
  if (t < 2.35) return "mid2";
  if (t >= 5.76) return ["mid2", "mid1", "droop"][Math.min(2, i - 72)];
  // perked: the leaves tremble under the drops, then every now and then
  const wet = t < POUR_OFF + 0.9;
  const k = wet ? (Math.floor(i / 2) % 2 ? "B" : "A") : i % 9 < 2 ? "B" : "A";
  let n: number;
  if (t < 2.8) n = 0;
  else if (t < 4.72) n = Math.min(FULL, 1 + Math.floor((t - 2.8) / 0.24));
  else if (t < 4.88) n = 9; // overshoot
  else if (t < 5.44) n = FULL;
  else n = Math.max(0, FULL - 2 * (i - 67)); // the leaf folds back in: the loop has to close
  return `${k}${n}`;
}

// ------------------------------------------------------------------ drops

/** Where a drop stops, per column: leaves, soil or floor. */
function floorAt(x: number, i: number): number {
  const f = plantFrames[plantAt(i / FPS, i)];
  const c = x - PLANT[0];
  if (c >= 0 && c < 13) {
    for (let r = 0; r < f.length; r++) if (f[r][c] !== ".") return PLANT[1] + r;
  }
  if (x >= POT[0] && x < POT[0] + 9) return POT[1];
  return 28;
}
const DROP_BOX = { x: 40, y: 8, w: 24, h: 21 };
const dropGrids = Array.from({ length: N }, () => blank(DROP_BOX.w, DROP_BOX.h));
const put = (i: number, x: number, y: number, ch: string) => {
  const c = x - DROP_BOX.x, r = y - DROP_BOX.y;
  if (i < N && r >= 0 && r < DROP_BOX.h && c >= 0 && c < DROP_BOX.w) dropGrids[i][r][c] = ch;
};
for (let i = 0; i < N; i++) {
  const t = i / FPS;
  if (t < POUR_ON || t > POUR_OFF) continue;
  // the rose: three holes across the spout's mouth
  const hole = (i % 3) - 1;
  const [tx, ty] = turn(14.2 + hole * 0.9, -5.0 + hole * 0.9, tilt(t));
  const x0 = CLAWD[0] + lean(t) + HAND[0] + tx;
  const y0 = CLAWD[1] + HAND[1] - lift(t) + ty;
  const vx = 0.42 + 0.22 * hash2(i, 1, 7);
  const vy = -0.35 - 0.2 * hash2(i, 2, 7);
  for (let k = 1; k < 30; k++) {
    const x = Math.round(x0 + vx * k);
    const y = Math.round(y0 + vy * k + 0.06 * k * k);
    if (y >= floorAt(x, i + k)) {
      const fy = floorAt(x, i + k) - 1;
      put(i + k, x - 1, fy, "W"); // a little splash
      put(i + k, x + 1, fy, "W");
      put(i + k + 1, x - 2, fy - 1, "W");
      break;
    }
    put(i + k, x, y, "W");
  }
}
const dropFrames: Record<string, string[]> = { none: rows(blank(DROP_BOX.w, DROP_BOX.h)) };
const dropName: string[] = [];
dropGrids.forEach((g, i) => {
  const empty = g.every((r) => r.every((ch) => ch === "."));
  dropName[i] = empty ? "none" : `d${i}`;
  if (!empty) dropFrames[`d${i}`] = rows(g);
});

// ------------------------------------------------------------------- cast

const BLINKS = new Set([8, 33, 34, 58]);

const cast: Cast = {
  palette: {
    B: "#d28d6f", // Clawd
    E: "#090200", // eyes
    N: "#729cd1", // can
    O: "#527daf", // can, darker
    W: "#bfe3f7", // water
    D: "#4f8f6f", // stem
    L: "#7fa598", // leaves
    F: "#b9d98c", // the new leaf
    K: "#8b403d", // pot
    R: "#ac5a52", // pot rim
  },
  parts: [
    {
      name: "pot",
      at: POT,
      frames: {
        pot: ["RRRRRRRRR", ".KKKKKKK.", ".KKKKKKK.", "..KKKKK.."],
      },
    },
    {
      name: "plant",
      at: PLANT,
      frames: plantFrames,
      cycle: track((t, i) => [plantAt(t, i), 0, 0]),
    },
    {
      name: "clawd",
      at: CLAWD,
      frames: {
        body: [
          "BBBBBBBBBBBBBBBB",
          "BBBBBBBBBBBBBBBB",
          "BBBBBBBBBBBBBBBB",
          "BBBBBBBBBBBBBBBB",
          "BBBBBBBBBBBBBBBB",
          "BBBBBBBBBBBBBBBB",
          "BBBBBBBBBBBBBBBB",
          "BBBBBBBBBBBBBBBB",
          "BBBBBBBBBBBBBBBB",
          "BBBBBBBBBBBBBBBB",
          "BBBBBBBBBBBBBBBB",
          "BBBBBBBBBBBBBBBB",
          "BB..BB....BB..BB",
          "BB..BB....BB..BB",
        ],
      },
      cycle: track((t, i) => ["body", lean(t), HOP[i] ?? 0]),
    },
    {
      name: "eyes",
      parent: "clawd",
      at: [3, 2],
      frames: {
        open: ["EE........EE", "EE........EE"],
        shut: ["BB........BB", "EE........EE"],
      },
      // looks at the plant while the can is up
      cycle: track((t, i) => [BLINKS.has(i) ? "shut" : "open", t >= 0.9 && t < 5.6 ? 1 : 0, t >= 2.9 && t < 4.6 ? 1 : 0]),
    },
    {
      name: "arm-left",
      parent: "clawd",
      at: [-2, 6],
      frames: { nub: ["BB", "BB", "BB", "BB"] },
      cycle: track((t, i) => ["nub", 0, (HOP[i] ?? 0) < 0 ? -2 : breathe(t, i + 3)]),
    },
    {
      name: "can",
      parent: "clawd",
      at: [HAND[0] + CAN_BOX.x0, HAND[1] + CAN_BOX.y0],
      frames: canFrames,
      cycle: track((t, i) => [`a${tilt(t)}`, 0, -lift(t) + breathe(t, i)]),
    },
    {
      name: "arm-right",
      parent: "clawd",
      at: [16, 6],
      frames: { nub: ["BB", "BB", "BB", "BB"] },
      cycle: track((t, i) => ["nub", 0, -lift(t) + breathe(t, i)]),
    },
    {
      name: "drops",
      at: [DROP_BOX.x, DROP_BOX.y],
      frames: dropFrames,
      cycle: track((_t, i) => [dropName[i], 0, 0]),
    },
  ],
};

export default scene({ width: W, height: H, loop: LOOP, fps: FPS, bg: "#1a1919", cast });
