/**
 * Fishing at night. Clawd sits in a small boat, casts, waits while the float
 * bobs, something tugs, he yanks a fish out, it wriggles free and plops back.
 * Compare against docs/refs/clawd-bote-pesca.png.
 *
 * The cast is built here in code: the rod, line, float and fish are computed
 * per frame from where Clawd's arm really is (pose() of the base cast), so the
 * tackle follows the boat's rocking exactly.
 */
import { hash2, noise2, orbit, pose, scene, smoothstep, twinkle, type Cast, type Part, type Step } from "#tenten";

const W = 96;
const H = 80;
const LOOP = 8;
const FPS = 12.5;
const N = LOOP * FPS; // 100 frames
const HORIZON = 58; // where the water starts
const FLOAT_X = 17;
const FLOAT_Y = 66; // water surface where the float sits
const ROD = 23;

// ── small helpers ───────────────────────────────────────────────────────
type Key = [t: number, v: number];
/** Eased value through keyframes; wraps around the loop. */
function key(t: number, keys: Key[]): number {
  const first = keys[0];
  const last = keys[keys.length - 1];
  const all: Key[] = [[last[0] - LOOP, last[1]], ...keys, [first[0] + LOOP, first[1]]];
  for (let i = 1; i < all.length; i++) {
    if (t <= all[i][0]) {
      const [t0, v0] = all[i - 1];
      const [t1, v1] = all[i];
      return v0 + (v1 - v0) * smoothstep(t0, t1, t);
    }
  }
  return last[1];
}
/** Timeline in seconds → cycle steps (weights are durations). */
function steps(frame: string, marks: [until: number, dx: number, dy: number][]): Step[] {
  let prev = 0;
  return marks.map(([until, dx, dy]) => {
    const s: Step = [frame, until - prev, dx, dy];
    prev = until;
    return s;
  });
}

// ── the story, in seconds ───────────────────────────────────────────────
const T_WHIP = 0.56; // rod starts forward
const T_LAND = 1.2; // float hits the water
const T_NIB1 = 4.72;
const T_NIB2 = 5.2;
const T_PULL = 5.76; // float dragged under
const T_YANK = 6.32; // Clawd heaves
const T_FREE = 6.8; // fish lets go in the air
const T_PLOP = 7.28; // fish back in the water
const T_HANG = 7.12; // float back under the rod tip
const FISH_X = 31;

/** Rod angle from vertical in degrees: + leans forward (left), − back. */
const rodAngle = (t: number) =>
  key(t, [
    [0, -34], [0.4, -50], [T_WHIP, -52], [0.8, 58], [1.04, 44], [1.6, 34], [2.6, 31], [3.6, 34], [4.6, 32],
    [T_NIB1, 32], [T_NIB1 + 0.12, 38], [T_NIB1 + 0.3, 32], [T_NIB2, 32], [T_NIB2 + 0.12, 39], [T_NIB2 + 0.3, 33],
    [T_PULL, 34], [T_PULL + 0.2, 52], [T_YANK, 56], [T_YANK + 0.24, 4], [T_YANK + 0.48, -24], [7.2, -14], [7.6, -24],
  ]);
/** How much the rod bends toward the load, in degrees at the tip. */
const rodBend = (t: number) =>
  key(t, [
    [0, 0], [T_WHIP, 0], [0.72, -26], [0.88, 14], [1.1, 0], [T_NIB1, 0], [T_NIB1 + 0.12, 10], [T_NIB1 + 0.3, 0],
    [T_NIB2, 0], [T_NIB2 + 0.12, 12], [T_NIB2 + 0.3, 0], [T_PULL, 0], [T_PULL + 0.24, 30], [T_YANK, 34],
    [T_YANK + 0.2, 40], [T_YANK + 0.5, 8], [7.1, 0],
  ]);
/** Slack in the line (how far the middle hangs below a straight line). */
const lineSag = (t: number) =>
  key(t, [
    [0, 0], [T_LAND - 0.1, -4], [T_LAND + 0.2, 1], [1.9, 6], [3.2, 5], [4.5, 6], [T_NIB1, 5], [T_NIB1 + 0.12, 2],
    [T_NIB1 + 0.36, 5], [T_NIB2, 5], [T_NIB2 + 0.12, 1], [T_NIB2 + 0.36, 4], [T_PULL, 3], [T_PULL + 0.16, 0], [7.9, 0],
  ]);
/** How deep the float sits (art pixels below its resting line). */
const floatDip = (t: number) =>
  key(t, [
    [T_LAND, 0], [T_LAND + 0.08, 3], [T_LAND + 0.4, -1], [T_LAND + 0.7, 0],
    [T_NIB1, 0], [T_NIB1 + 0.08, 2], [T_NIB1 + 0.28, 0], [T_NIB2, 0], [T_NIB2 + 0.08, 3], [T_NIB2 + 0.3, 0],
    [T_PULL, 0], [T_PULL + 0.16, 5], [T_YANK, 6],
  ]) + (t > T_LAND + 0.8 && t < T_NIB1 ? (Math.sin((2 * Math.PI * t) / 1.6) > 0.3 ? 1 : 0) : 0);

// ── base cast: boat and Clawd (same drawings as characters/clawd.json) ──
const palette = {
  B: "#d28d6f", E: "#090200", L: "#c0945f", D: "#704b24",
  R: "#8f8fc9", // rod, the lavender of the reference
  W: "#e9e9e9", // line and splashes
  F: "#e0563f", // float
  S: "#9fc3d6", // fish
  s: "#5f8ea6",
};
const base: Part[] = [
  {
    name: "boat",
    at: [46, 61],
    frames: {
      hull: [
        ".LL.............................LL.",
        "LLDL...........................LDLL",
        "LDDLLL.......................LLLDDL",
        "LLDDDLLLLLLLLLLLLLLLLLLLLLLLLLDDDLL",
        ".LLDDDDDDDDDDDDDDDDDDDDDDDDDDDDDLL.",
        ".LLLDDDDDDDDDDDDDDDDDDDDDDDDDDDLLL.",
        "..LLLLLLLLLLLLLLLLLLLLLLLLLLLLLLL..",
        "...LLDDDDDDDDDDDDDDDDDDDDDDDDDLL...",
        "....LLLLLLLLLLLLLLLLLLLLLLLLLLL....",
        "......LLLLLLLLLLLLLLLLLLLLLLL......",
      ],
    },
    // the tug drags the boat a pixel toward the fish, the heave pushes it back
    cycle: { period: LOOP, steps: steps("hull", [[0.72, 0, 0], [1.2, 1, 0], [T_PULL + 0.16, 0, 0], [T_YANK + 0.08, -1, 0], [T_YANK + 0.56, 1, 0], [LOOP, 0, 0]]) },
    sway: [{ axis: "y", amp: 1, period: 4 }],
    rock: { amp: 1, period: 4, phase: 0.25 },
  },
  {
    name: "clawd",
    parent: "boat",
    at: [9, -11],
    frames: {
      body: [
        "BBBBBBBBBBBBBBBB", "BBBBBBBBBBBBBBBB", "BBBBBBBBBBBBBBBB", "BBBBBBBBBBBBBBBB", "BBBBBBBBBBBBBBBB", "BBBBBBBBBBBBBBBB",
        "BBBBBBBBBBBBBBBB", "BBBBBBBBBBBBBBBB", "BBBBBBBBBBBBBBBB", "BBBBBBBBBBBBBBBB", "BBBBBBBBBBBBBBBB", "BBBBBBBBBBBBBBBB",
        "BB..BB....BB..BB", "BB..BB....BB..BB",
      ],
    },
    // leans back to wind up, forward to throw, is pulled, heaves back
    cycle: {
      period: LOOP,
      steps: steps("body", [
        [T_WHIP + 0.08, 1, 0], [0.72, 0, 0], [1.12, -1, 0], [2.4, 0, 0], [2.48, 0, 1], [3.9, 0, 0], [3.98, 0, 1], [T_NIB1 + 0.08, 0, 0],
        [T_NIB1 + 0.24, -1, 0], [T_NIB2 + 0.08, 0, 0], [T_NIB2 + 0.24, -1, 0], [T_PULL + 0.08, 0, 0], [T_PULL + 0.24, -1, 0],
        [T_YANK + 0.08, -2, 0], [T_YANK + 0.16, 0, 0], [T_YANK + 0.64, 1, -1], [7.2, 1, 0], [7.6, 0, 0], [LOOP, 1, 0],
      ]),
    },
  },
  {
    name: "eyes",
    parent: "clawd",
    at: [3, 2],
    frames: {
      open: ["EE........EE", "EE........EE"],
      shut: ["BB........BB", "EE........EE"],
    },
    // watches the float (left), blinks, looks up when the fish flies
    cycle: {
      period: LOOP,
      steps: [
        ["open", 0.56, 1, 0], ["open", 0.24, 0, 0], ["open", 1.2, -1, 0], ["shut", 0.08, -1, 0], ["open", 1.44, -1, 0], ["shut", 0.08, -1, 0],
        ["open", 0.24, -1, 0], ["shut", 0.08, -1, 0], ["open", 0.8, -1, 0], ["open", 1.04, -2, 0], ["open", 0.56, -2, 1],
        ["open", 0.56, -1, -1], ["open", 0.4, -1, 0], ["shut", 0.08, 0, 0], ["open", 0.64, 0, 0],
      ],
    },
  },
  {
    name: "arm-right",
    parent: "clawd",
    at: [16, 6],
    frames: { nub: ["BB", "BB", "BB", "BB"] },
    cycle: { period: LOOP, steps: steps("nub", [[T_WHIP + 0.08, 0, -1], [T_PULL + 0.16, 0, 0], [T_YANK + 0.08, 0, 1], [T_YANK + 0.64, 0, -1], [7.6, 0, 0], [LOOP, 0, -1]]) },
  },
  {
    name: "arm-left",
    parent: "clawd",
    at: [-2, 6],
    frames: { nub: ["BB", "BB", "BB", "BB"] },
    // the arm that holds the rod: up to wind up, down on the throw and tugs
    cycle: {
      period: LOOP,
      steps: steps("nub", [
        [0.32, 0, -2], [T_WHIP + 0.08, 0, -3], [0.72, 0, -1], [1.04, 0, 1], [T_NIB1 + 0.08, 0, 0], [T_NIB1 + 0.24, 0, 1],
        [T_NIB2 + 0.08, 0, 0], [T_NIB2 + 0.24, 0, 1], [T_PULL + 0.08, 0, 0], [T_PULL + 0.24, 0, 1], [T_YANK + 0.08, 0, 2],
        [T_YANK + 0.16, 0, 0], [T_YANK + 0.32, 0, -2], [T_YANK + 0.64, 0, -3], [7.2, 0, -2], [7.6, 0, -1], [LOOP, 0, -2],
      ]),
    },
  },
];

// ── tackle: rod, line, float, fish, splashes — one drawing per frame ────
type Pt = [number, number];
function grip(t: number): Pt {
  const arm = pose({ palette, parts: base }, t).find((p) => p.part.name === "arm-left")!;
  return [arm.x, arm.y + 1];
}
const rad = (deg: number) => (deg * Math.PI) / 180;
function rodPoints(t: number): { g: Pt; mid: Pt; tip: Pt } {
  const g = grip(t);
  const a = rodAngle(t);
  const b = rodBend(t);
  const mid: Pt = [g[0] - ROD * 0.55 * Math.sin(rad(a)), g[1] - ROD * 0.55 * Math.cos(rad(a))];
  const tip: Pt = [mid[0] - ROD * 0.45 * Math.sin(rad(a + b)), mid[1] - ROD * 0.45 * Math.cos(rad(a + b))];
  return { g, mid, tip };
}
const HANG = 12; // line length while it dangles from the tip
function hangPoint(t: number): Pt {
  // the float lags behind the tip, so it swings
  const now = rodPoints(t).tip;
  const before = rodPoints((t - 0.24 + LOOP) % LOOP).tip;
  const dx = Math.max(-6, Math.min(6, (before[0] - now[0]) * 0.8));
  const settle = t > T_HANG ? 3.5 * Math.exp(-(t - T_HANG) * 3) * Math.cos((t - T_HANG) * 9) : 0;
  return [now[0] + dx + settle, now[1] + HANG - Math.abs(dx) * 0.3];
}
/** Where the end of the line (the float) is. */
function lineEnd(t: number): Pt {
  if (t < T_WHIP + 0.08 || t >= T_HANG) return hangPoint(t);
  if (t < T_LAND) {
    const from = hangPoint(T_WHIP + 0.08);
    const u = (t - T_WHIP - 0.08) / (T_LAND - T_WHIP - 0.08);
    const e = u * (2 - u) * 0.75 + u * 0.25;
    return [from[0] + (FLOAT_X - from[0]) * e, from[1] + (FLOAT_Y - from[1]) * u * u - 22 * 4 * u * (1 - u) * (1 - u * 0.5)];
  }
  if (t < T_YANK) return [FLOAT_X - (t > T_PULL ? Math.round(key(t, [[T_PULL, 0], [T_YANK, 2]])) : 0), FLOAT_Y + floatDip(t)];
  const to = hangPoint(T_HANG);
  const u = (t - T_YANK) / (T_HANG - T_YANK);
  const e = smoothstep(0, 1, u);
  return [FLOAT_X - 2 + (to[0] - FLOAT_X + 2) * e, FLOAT_Y + 6 + (to[1] - FLOAT_Y - 6) * (1 - (1 - u) ** 2.2) - 5 * Math.sin(Math.PI * u)];
}
/** The fish: on the hook, then falling on its own. */
function fish(t: number): { at: Pt; hooked: boolean; n: number } | undefined {
  if (t < T_YANK + 0.07 || t > T_PLOP) return undefined;
  if (t < T_FREE) return { at: lineEnd(t), hooked: true, n: Math.round((t - T_YANK) * FPS) };
  const [x0, y0] = lineEnd(T_FREE);
  const u = (t - T_FREE) / (T_PLOP - T_FREE);
  return { at: [x0 + (FISH_X - x0) * u, y0 + 3 - 9 * u + (FLOAT_Y + 6 - y0) * u * u], hooked: false, n: Math.round((t - T_FREE) * FPS) };
}

const FISH_HOOKED = [
  ["..S..", ".SES.", "SSSSS", "SSSSS", ".sSs.", "..S..", ".SSS.", "S...S"],
  ["..S..", ".SES.", "SSSSS", "SSSSS", ".sSs.", "...S.", "..SSS", ".S..S"],
  ["..S..", ".SES.", "SSSSS", "SSSSS", ".sSs.", ".S...", "SSS..", "S..S."],
];
const FISH_FREE = [
  ["SS.....", "sSSSS.S", "SESSSSS", ".SSS..S"], // diving, nose down-left
  [".SSS..S", "SESSSSS", "sSSSS.S", "SS....."],
];
/** [seconds, x, strength] — everything that breaks the surface. */
const SPLASHES: [number, number, number][] = [
  [T_LAND, FLOAT_X, 1], [T_NIB1, FLOAT_X, 0.45], [T_NIB2, FLOAT_X, 0.55], [T_PULL + 0.08, FLOAT_X, 0.9], [T_YANK + 0.08, FLOAT_X - 1, 1.3], [T_PLOP, FISH_X, 1.2],
];

function tackleFrame(t: number): string[] {
  const g: string[][] = Array.from({ length: H }, () => Array<string>(W).fill("."));
  const put = (x: number, y: number, c: string, clip = H) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && x < W && y >= 0 && y < Math.min(H, clip)) g[y][x] = c;
  };
  /** A curve through three points, one pixel wide, no gaps. */
  const curve = (a: Pt, b: Pt, c: Pt, color: string, clip = H) => {
    const n = 80;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const v = 1 - u;
      put(v * v * a[0] + 2 * u * v * b[0] + u * u * c[0], v * v * a[1] + 2 * u * v * b[1] + u * u * c[1], color, clip);
    }
  };
  const { g: hand, mid, tip } = rodPoints(t);
  const end = lineEnd(t);
  const inWater = t >= T_LAND && t < T_YANK + 0.08;
  const surface = FLOAT_Y + 1; // nothing of the tackle shows below this while it floats

  // line: from the tip to the float, hanging by its slack
  const sag = lineSag(t);
  const flying = t > T_WHIP + 0.08 && t < T_LAND;
  const ctrl: Pt = flying
    ? [(tip[0] + end[0]) / 2 + 3, Math.min(tip[1], end[1]) - 3 + sag]
    : [(tip[0] + end[0]) / 2 + (inWater ? sag * 0.6 : 0), (tip[1] + end[1]) / 2 + sag];
  curve(tip, ctrl, end, "W", inWater ? surface : H);

  // rod: lavender, bending at the tip
  curve(hand, mid, tip, "R");
  put(tip[0], tip[1], "W");

  // fish
  const f = fish(t);
  if (f) {
    const rows = f.hooked ? FISH_HOOKED[f.n % 3] : FISH_FREE[f.at[1] > 52 ? 0 : 1];
    const ox = Math.round(f.at[0]) - (f.hooked ? 2 : 3);
    const oy = Math.round(f.at[1]) + (f.hooked ? 2 : -2);
    rows.forEach((row, r) => [...row].forEach((ch, c) => ch !== "." && put(ox + c, oy + r, ch, f.hooked ? H : FLOAT_Y + 2)));
  }

  // float: red cap, white foot; the water hides what is under the surface
  const fx = Math.round(end[0]);
  const fy = Math.round(end[1]);
  const clip = inWater ? surface : H;
  for (const dx of [0, 1]) {
    put(fx - 1 + dx, fy - 3, "F", clip);
    put(fx - 1 + dx, fy - 2, "F", clip);
    put(fx - 1 + dx, fy - 1, "W", clip);
  }
  put(fx, fy - 4, "W", clip);

  // splashes: drops thrown up from the surface, falling back
  for (const [ts, sx, k] of SPLASHES) {
    const age = Math.round((t - ts) * FPS);
    if (age < 0 || age > 6) continue;
    const a = age / 6;
    const up = k * 7 * 4 * a * (1 - a);
    if (age === 0) continue;
    put(sx - 1 - age * 0.9 * k, FLOAT_Y - up, "W");
    put(sx + 1 + age * 0.9 * k, FLOAT_Y - up * 0.8, "W");
    if (k > 0.8) {
      put(sx - age * 0.3, FLOAT_Y - up * 1.35, "W");
      put(sx + 2 + age * 0.4, FLOAT_Y - up * 1.15 - 1, "W");
      put(sx - 3 - age * 1.3, FLOAT_Y - up * 0.5, "W");
    }
  }
  return g.map((row) => row.join(""));
}

const tackle: Part = { name: "tackle", at: [0, 0], frames: {}, cycle: { period: LOOP, phase: 0.5 / N, steps: [] } };
for (let i = 0; i < N; i++) {
  tackle.frames[`f${i}`] = tackleFrame(i / FPS);
  tackle.cycle!.steps.push([`f${i}`, 1]);
}
// the hand goes over the rod, so the arm is drawn after the tackle
const cast: Cast = { palette, parts: [...base.slice(0, -1), tackle, base[base.length - 1]] };

// ── background: night, a lake that glitters, rings where things land ────
function rings(x: number, y: number, t: number): number {
  let v = 0;
  for (const [ts, sx, k] of SPLASHES) {
    const age = (t - ts + LOOP) % LOOP;
    if (age > 2.2) continue;
    const r = 1.5 + age * 9;
    const d = Math.hypot(x - sx, (y - FLOAT_Y - 1.5) * 3.2);
    const fade = (1 - age / 2.2) * Math.min(1, k + 0.2);
    if (Math.abs(d - r) < 1.1) v = Math.max(v, 0.62 * fade);
    if (age > 0.5 && Math.abs(d - (r - 5)) < 0.9) v = Math.max(v, 0.45 * fade);
  }
  return v;
}
function water(x: number, y: number, u: number): number {
  const [ox, oy] = orbit(u, 0.8);
  // long horizontal streaks of glitter that drift and come back
  const band = noise2(x / 22 + ox * 0.5, y / 3.2 + oy * 0.4, 9);
  const streak = noise2(x / 6 + ox, y / 1.5 + oy, 5);
  const glint = 0.6 * streak + 0.4 * twinkle(x, y, u, 31);
  const depth = 0.75 + 0.25 * smoothstep(HORIZON, H, y);
  let v = 0.5 * depth * smoothstep(0.32, 0.55, band) * smoothstep(0.3, 0.55, glint);
  // the far edge of the lake: a thin broken line of light
  if (y < HORIZON + 1.5) v = Math.max(v, noise2(x / 9 + ox, 0, 13) > 0.35 ? 0.28 + 0.16 * twinkle(x, y, u, 17) : 0);
  // the boat's shadow keeps the water under it dark
  const shade = Math.hypot((x - 64) / 24, (y - 70) / 5);
  v *= smoothstep(0.75, 1.15, shade);
  return v;
}
function tone(x: number, y: number, t: number): number {
  const u = t / LOOP;
  if (y >= HORIZON) return Math.max(water(x, y, u), y > FLOAT_Y - 3 ? rings(x, y, t) : 0);
  // a few stars, each on its own slow blink
  const ix = Math.round(x);
  const iy = Math.round(y / 1.5);
  if (hash2(ix, iy, 41) < 0.004) return 0.12 + 0.3 * twinkle(x, y, u, 43, 3);
  return 0;
}

export default scene({ width: W, height: H, loop: LOOP, fps: FPS, tone, cast });
