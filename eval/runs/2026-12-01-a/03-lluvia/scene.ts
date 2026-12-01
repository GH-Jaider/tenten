/**
 * Clawd under a big yellow umbrella while it rains. The rain, the clouds, the
 * ground and the puddle are dots (tone); Clawd, the umbrella, the drips from
 * its rim and the patter on top are the cast, built here with code because
 * the canopy and the drip paths are easier to compute than to type.
 * Style reference: docs/refs/clawd-chispa.png.
 */
import { halftone, hash2, orbit, scene, smoothstep, twinkle, type Cast, type Part, type Step } from "#tenten";

const W = 116;
const H = 96;
const LOOP = 4;
const FPS = 12.5;
const GROUND_ROW = 33; // dot row where the ground starts (art y = 66)

// ── layout (art pixels) ──────────────────────────────────────────────────
const CLAWD: [number, number] = [46, 50]; // sprite is 24 wide: arm, body, arm
const CANOPY_X = 44; // canopy spans 44..93, 25 blocks of 2 px
const CANOPY_Y = 30;
const CANOPY_BLOCKS = [1, 9, 15, 19, 23, 25, 25]; // row widths, top to bottom
const TIPS = [0, 6, 12, 18, 24]; // blocks kept in the scalloped last row
const PUDDLE = { cx: 93, cy: 81, rx: 22, ry: 11 };

// ── the cast ─────────────────────────────────────────────────────────────
function canopy(): string[] {
  const rows: string[] = [];
  CANOPY_BLOCKS.forEach((n, r) => {
    const last = r === CANOPY_BLOCKS.length - 1;
    let row = "";
    for (let b = 0; b < 25; b++) {
      const pad = (25 - n) / 2;
      const inside = b >= pad && b < 25 - pad;
      let ch = ".";
      if (inside) ch = r === 0 ? "S" : last ? (TIPS.includes(b) ? "O" : ".") : TIPS.includes(b) && r > 1 ? "O" : "Y";
      row += ch + ch;
    }
    rows.push(row, row);
  });
  return rows;
}

/** A drop that swells at a rim tip, falls `fall` pixels speeding up, and
 *  leaves a little crown where it lands. */
function drip(name: string, x: number, fall: number, period: number, phase: number): Part {
  const blank = ["...", "...", "..."];
  const steps: Step[] = [["none", 1], ["bead", 1.5], ["drop", 1.5]];
  const n = 7;
  for (let i = 1; i <= n; i++) steps.push(["drop", 1, 0, Math.round(fall * (i / n) ** 1.7)]);
  steps.push(["crown", 1, 0, fall], ["wide", 1, 0, fall]);
  return {
    name, at: [x - 1, CANOPY_Y + 14], cycle: { period, phase, steps },
    frames: {
      none: blank,
      bead: [".W.", "...", "..."],
      drop: [".W.", ".W.", "..."],
      crown: ["...", "W.W", "..."],
      wide: ["...", "...", "W.W"].map((r, i) => (i === 1 ? "..." : r)),
    },
  };
}

/** Raindrops bursting on top of the canopy: a few bright pixels hopping
 *  along its outline, different in every drawing. */
function patter(): Part {
  const frames: Record<string, string[]> = {};
  const steps: Step[] = [];
  const N = 10;
  for (let f = 0; f < N; f++) {
    const rows = Array.from({ length: 14 }, () => Array<string>(50).fill("."));
    for (let k = 0; k < 4; k++) {
      // each splash lives two drawings: low, then one pixel higher and wider
      for (const age of [0, 1]) {
        const born = (f - age + N) % N;
        const x = 2 + Math.floor(hash2(born, k, 71) * 46);
        const b = Math.floor(x / 2);
        const r = CANOPY_BLOCKS.findIndex((n) => b >= (25 - n) / 2 && b < 25 - (25 - n) / 2);
        const y = r * 2 - 1 - age; // just above the canopy surface there
        if (y < 0) continue;
        if (age === 0) rows[y][x] = "W";
        else {
          if (x > 0) rows[y][x - 1] = "W";
          if (x < 49) rows[y][x + 1] = "W";
        }
      }
    }
    frames[`p${f}`] = rows.map((r) => r.join(""));
    steps.push([`p${f}`, 1]);
  }
  return { name: "patter", parent: "umbrella", at: [0, 0], frames, cycle: { period: 0.8, steps } };
}

const A = "A".repeat(16);
const cast: Cast = {
  palette: {
    A: "#d08667", G: "#b9775c", E: "#121212",
    Y: "#f1d599", O: "#e3b86b", S: "#806154", W: "#f4f6f7",
  },
  parts: [
    // the legs stay planted; the body breathes one pixel down onto them
    { name: "legs", at: [CLAWD[0], CLAWD[1] + 12], frames: { stand: Array(4).fill("....AA..AA....AA..AA....") } },
    {
      name: "clawd", at: CLAWD,
      frames: {
        body: [
          ...Array(6).fill("...." + A + "...."),
          ...Array(4).fill("AAAA" + A + "...."),
          ...Array(2).fill("...." + A + "...."),
        ],
      },
      cycle: { period: 2, phase: 0.2, steps: [["body", 13], ["body", 12, 0, 1]] },
    },
    {
      // he blinks, and now and then looks up at the canopy
      name: "eyes", parent: "clawd", at: [8, 2],
      frames: {
        open: ["EE......EE", "EE......EE"],
        shut: ["..........", "EE......EE"],
      },
      cycle: {
        period: 4,
        steps: [
          ["open", 10], ["shut", 1], ["open", 11], ["open", 1, 1, 0], ["open", 8, 1, -1],
          ["open", 1, 1, 0], ["open", 9], ["shut", 1], ["open", 8],
        ],
      },
    },
    {
      // the raised arm; the umbrella rides on it, so it breathes with it
      name: "arm", parent: "clawd", at: [20, 4],
      frames: { up: ["GGGG", "GGGG", "GGGG", "GGGG"] },
      cycle: {
        period: 2,
        steps: [["up", 9], ["up", 3, 0, -1], ["up", 10, 0, -1], ["up", 3, 0, 0]],
      },
    },
    {
      name: "handle", parent: "arm", at: [2, -10],
      frames: {
        rod: [
          ...Array(16).fill("SS...."),
          "SS..SS", "SS..SS", ".SSSS.", ".SSSS.",
        ],
      },
    },
    { name: "umbrella", parent: "arm", at: [CANOPY_X - CLAWD[0] - 20, CANOPY_Y - CLAWD[1] - 4], frames: { open: canopy() } },
    patter(),
    drip("drip-left", CANOPY_X + 1, 20, 2, 0.3),
    drip("drip-mid", CANOPY_X + 37, 20, 4, 0.55),
    drip("drip-right", CANOPY_X + 49, PUDDLE.cy - 3 - (CANOPY_Y + 14), 1, 0),
  ],
};

// ── the background ───────────────────────────────────────────────────────
/** A soft-edged blob: faint inside, bold at the rim, nothing outside. */
function blob(x: number, y: number, cx: number, cy: number, rx: number, ry: number): number {
  const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
  return d > 1 ? 0 : 0.2 + 0.3 * smoothstep(0.5, 0.95, d);
}

const SLANT = 3; // the rain leans one dot column to the left every 3 rows
const CANOPY_ROW = 21; // dot row of the canopy rim
const mod = (a: number, n: number): number => ((a % n) + n) % n;

/** How far behind the head of a raindrop this dot is, or -1 if its lane is
 *  empty. Lanes run diagonally; each has its own spacing and start. */
function behindDrop(i: number, j: number, frame: number): number {
  const lane = i + Math.floor(j / SLANT);
  if (hash2(lane, 0, 9) > 0.86) return -1;
  const gap = hash2(lane, 1, 9) < 0.5 ? 20 : 25; // rows between drops; divides 100
  const head = 2 * frame + Math.floor(hash2(lane, 2, 9) * gap); // 2 rows a frame
  return mod(head - j, gap);
}

/** Dots under the umbrella stay dry: follow the lane up to the rim. */
function dry(i: number, j: number): boolean {
  if (j < CANOPY_ROW - 5) return false;
  const atRim = i + Math.floor(j / SLANT) - Math.floor(CANOPY_ROW / SLANT);
  return atRim >= CANOPY_X / 2 - 1 && atRim <= CANOPY_X / 2 + 25;
}

function tone(ax: number, ay: number, t: number): number {
  const i = Math.floor(ax / 2);
  const j = Math.floor(ay / 2);
  const u = t / LOOP;
  const frame = Math.round(t * FPS);

  if (j >= GROUND_ROW) {
    // the puddle: dark water with a dotted rim, rings spreading from where
    // the drip lands, one per drip
    const d = Math.hypot((ax - PUDDLE.cx) / PUDDLE.rx, (ay - PUDDLE.cy) / PUDDLE.ry);
    if (d < 1) {
      if (d > 0.86) return 0.42;
      const ring = mod(t - 0.75 - d * 1.4, 1); // 0 right as a ring passes
      const crest = ring < 0.3 ? 0.8 : ring < 0.5 ? 0.45 : 0;
      return crest * (1 - 0.55 * d);
    }
    // wet ground: an even carpet; where a raindrop lands a dot swells and
    // its neighbours answer a moment later
    let v = 0.2;
    if (j <= GROUND_ROW + 6 && !dry(i, j)) {
      // only some lanes end on this row, so the splashes scatter in depth
      const lands = (lane: number) => GROUND_ROW + Math.floor(hash2(lane, 3, 9) * 7);
      const lane = i + Math.floor(j / SLANT);
      const k = behindDrop(i, j, frame);
      if (k >= 0 && k < 4 && lands(lane) === j) v = [0.95, 0.75, 0.5, 0.35][k];
      for (const side of [-1, 1]) {
        const kk = behindDrop(i + side, j, frame);
        if (kk >= 2 && kk < 5 && lands(lane + side) === j) v = Math.max(v, 0.5);
      }
    }
    if (hash2(i, j, 3) < 0.05) v = Math.max(v, 0.2 + 0.35 * twinkle(i, j, u, 5, 2));
    return v;
  }

  // heavy clouds along the top, drifting a little and coming back
  const x = ax / 2;
  const y = ay / 2;
  const [cx] = orbit(u, 1.3);
  const cloud = Math.max(
    blob(x + cx, y, 12, 4, 13, 4.6), blob(x + cx, y, 34, 3, 12, 4), blob(x + cx * 0.6, y, 50, 5, 10, 4.4),
    blob(x + cx * 0.6, y, 24, 7, 7, 2.6),
  );
  if (cloud > 0) return cloud;

  // rain: a bright head and a thinning tail, falling 2 rows a frame
  if (dry(i, j)) return 0;
  const k = behindDrop(i, j, frame);
  // a lane's drop ends on the row where it lands
  if (k < 0 || k > 3) return 0;
  return [0.75, 0.55, 0.4, 0.25][k];
}

export default scene({
  width: W, height: H, loop: LOOP, fps: FPS,
  bg: "#181818", ink: "#9a9a9a", dots: halftone(2),
  tone, cast,
});
