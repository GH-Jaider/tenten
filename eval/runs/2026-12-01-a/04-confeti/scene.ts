/**
 * Clawd celebrates: squints with joy, throws his arms up and hops while
 * confetti falls around him. Compare against docs/refs/clawd-confeti.png.
 *
 * The cast is built with code: the choreography is a per-frame table and the
 * confetti is ~30 small parts whose fall is computed. Clawd is drawn at 2 art
 * pixels per block so the confetti can be finer than he is.
 */
import { halftone, hash2, scene, twinkle, type Cast, type Part, type Step } from "#tenten";

const W = 104;
const H = 78;
const LOOP = 4;
const FPS = 12.5;
const N = LOOP * FPS; // 50 frames

/** Block drawing → art pixels (each block is 2×2). */
const big = (rows: string[]): string[] =>
  rows.flatMap((r) => {
    const wide = [...r].map((c) => c + c).join("");
    return [wide, wide];
  });

// ── Clawd, in blocks ──
const BODY = [
  "GGGGGGGGGGGGGGGG",
  "GGGGGGGGGGGGGGGG",
  "GGGGGGGGGGGGGGGG",
  "AAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAA",
  "GG..GG....GG..GG",
  "AA..AA....AA..AA",
];
const E16 = "................";
/** squashed: one block shorter, legs tucked */
const CROUCH = [E16, ...BODY.slice(0, 13), "AA..AA....AA..AA"];
/** stretched in the air: legs dangle one block longer (drawn lower by nudge) */

const EYES_OPEN = ["EE......EE", "EE......EE"];
// each eye is a little "^": 4 wide
const EYES_OPEN_W = [".EE......EE.", ".EE......EE.", "............"];
const EYES_HALF = ["............", ".EE......EE.", "............"];
const EYES_JOY = [".EE......EE.", "E..E....E..E", "............"];
const EYES_JOY_BIG = [".EE......EE.", "E..E....E..E", "............"];
void EYES_OPEN;
void EYES_JOY_BIG;

// arms: 4 blocks wide, 10 tall; rows 6..9 are the resting nub
const armRows = (fill: (r: number, c: number) => boolean): string[] =>
  Array.from({ length: 10 }, (_, r) => Array.from({ length: 4 }, (_, c) => (fill(r, c) ? "A" : ".")).join(""));
// c = 0 is the outer side (left arm); the right arm is mirrored
const ARM = {
  out: armRows((r) => r >= 6),
  lift: armRows((r, c) => (c < 2 ? r >= 4 && r < 8 : r >= 5 && r < 9)),
  high: armRows((r, c) => (c < 2 ? r >= 2 && r < 7 : r >= 4 && r < 8)),
  up: armRows((r, c) => (c < 2 ? r >= 0 && r < 6 : r >= 3 && r < 7)),
};
const mirror = (rows: string[]): string[] => rows.map((r) => [...r].reverse().join(""));

// ── choreography: one entry per frame ──
type Beat = { body: "body" | "crouch"; dy: number; eyes: "open" | "half" | "joy"; arm: keyof typeof ARM; armDy: number };
const beats: Beat[] = [];
const push = (b: Partial<Beat>) => beats.push({ body: "body", dy: 0, eyes: "joy", arm: "up", armDy: 0, ...b });

// idle, a small breath (0..6)
for (const d of [0, 0, 0, 0, 0, 0, 0]) push({ dy: d, eyes: "open", arm: "out" });
// anticipation: sink, squint (7..10)
push({ dy: 1, eyes: "half", arm: "out", armDy: 1 });
push({ body: "crouch", eyes: "joy", arm: "out", armDy: 2 });
push({ body: "crouch", eyes: "joy", arm: "out", armDy: 3 });
push({ body: "crouch", eyes: "joy", arm: "lift", armDy: 2 });
// big jump: arms fly up (11..20)
const JUMP1 = [-3, -6, -8, -10, -11, -11, -10, -8, -5, -2];
JUMP1.forEach((dy, i) => push({ dy, arm: i === 0 ? "high" : "up", armDy: i < 5 ? 0 : -1 }));
// land (21..22)
push({ body: "crouch", arm: "up", armDy: 2 });
push({ dy: 1, arm: "up", armDy: 1 });
// second hop, arms pump (23..30)
const JUMP2 = [-2, -5, -7, -8, -8, -7, -5, -2];
JUMP2.forEach((dy, i) => push({ dy, arm: i < 2 ? "high" : "up", armDy: i < 4 ? 0 : -1 }));
// land (31..32)
push({ body: "crouch", arm: "up", armDy: 2 });
push({ dy: 1, arm: "up", armDy: 1 });
// third, small hop (33..38)
const JUMP3 = [-2, -4, -5, -5, -4, -2];
JUMP3.forEach((dy, i) => push({ dy, arm: i < 1 ? "high" : "up", armDy: i < 3 ? 0 : -1 }));
// settle: little bounce, arms wave then come down (39..49)
push({ dy: 1, arm: "up", armDy: 1 });
push({ dy: 0, arm: "up", armDy: 0 });
push({ dy: 0, arm: "up", armDy: -1 });
push({ dy: 0, arm: "up", armDy: 0 });
push({ dy: 0, arm: "high", armDy: 0 });
push({ dy: 0, arm: "high", armDy: 1 });
push({ dy: 0, arm: "lift", armDy: 0 });
push({ dy: 0, arm: "lift", armDy: 1, eyes: "half" });
push({ dy: 0, arm: "out", armDy: -1, eyes: "half" });
push({ dy: 0, arm: "out", armDy: 1, eyes: "open" });
push({ dy: 0, arm: "out", armDy: 0, eyes: "open" });
if (beats.length !== N) throw new Error(`choreography has ${beats.length} frames, wants ${N}`);

const crouchDy = (b: Beat) => (b.body === "crouch" ? 2 : 0);
const clawdParts: Part[] = [
  {
    name: "clawd",
    at: [36, 44],
    frames: { body: big(BODY), crouch: big(CROUCH) },
    cycle: { period: LOOP, steps: beats.map((b): Step => [b.body, 1, 0, b.dy]) },
  },
  {
    name: "eyes",
    parent: "clawd",
    at: [4, 10],
    frames: { open: big(EYES_OPEN_W), half: big(EYES_HALF), joy: big(EYES_JOY) },
    cycle: { period: LOOP, steps: beats.map((b): Step => [b.eyes, 1, 0, crouchDy(b)]) },
  },
  {
    name: "arm-left",
    parent: "clawd",
    at: [-8, 2],
    frames: Object.fromEntries(Object.entries(ARM).map(([k, v]) => [k, big(v)])),
    cycle: { period: LOOP, steps: beats.map((b): Step => [b.arm, 1, 0, b.armDy + crouchDy(b)]) },
  },
  {
    name: "arm-right",
    parent: "clawd",
    at: [32, 2],
    frames: Object.fromEntries(Object.entries(ARM).map(([k, v]) => [k, big(mirror(v))])),
    // the right arm trails the left by a frame while it is up: less robotic
    cycle: {
      period: LOOP,
      steps: beats.map((b, i): Step => {
        const late = beats[(i + N - 1) % N];
        const dy = b.arm === "up" && late.arm === "up" ? late.armDy : b.armDy;
        return [b.arm, 1, 0, dy + crouchDy(b)];
      }),
    },
  },
];

// ── confetti: small pieces that tumble as they fall ──
const SHAPES: Record<string, string[]> = {
  v: ["##..", "##..", "##..", "##.."],
  d1: ["##..", "##..", "..##", "..##"],
  h: ["....", "####", "####", "...."],
  d2: ["..##", "..##", "##..", "##.."],
  e: ["....", "##..", "##..", "...."], // edge-on: a single block
};
const TUMBLE = ["v", "d1", "h", "e", "d2", "v", "e", "h"];
const COLORS = ["O", "P", "B"];

function confetti(i: number, front: boolean): Part {
  const r = (k: number) => hash2(i, k, 77);
  const color = COLORS[i % 3];
  const paint = (rows: string[]) => rows.map((row) => row.replaceAll("#", color));
  const x0 = Math.round(2 + ((i * 37 + r(0) * 9) % (W - 6)));
  // distance fallen per loop: more than the canvas, so the wrap is off-screen
  const travel = Math.round(H + 10 + r(1) * 50);
  const phase = r(2);
  const spin = 2 + Math.floor(r(3) * 3); // frames per tumble drawing
  const spinOff = Math.floor(r(4) * 8);
  const drift = 2 + r(5) * 3; // flutter width
  const flutters = 2 + Math.floor(r(6) * 3); // whole number per loop
  const steps: Step[] = [];
  for (let f = 0; f < N; f++) {
    const u = (f / N + phase) % 1;
    const y = Math.round(-6 + u * travel);
    const x = Math.round(drift * Math.sin(2 * Math.PI * (flutters * (f / N) + r(7))));
    steps.push([TUMBLE[(Math.floor(f / spin) + spinOff) % TUMBLE.length], 1, x, y]);
  }
  return {
    name: `confetti-${front ? "f" : "b"}${i}`,
    at: [x0, 0],
    frames: Object.fromEntries(Object.keys(SHAPES).map((k) => [k, paint(SHAPES[k])])),
    cycle: { period: LOOP, steps },
  };
}

const behind = Array.from({ length: 16 }, (_, i) => confetti(i, false));
const inFront = Array.from({ length: 9 }, (_, i) => confetti(i + 16, true));

const cast: Cast = {
  palette: {
    A: "#d98a6b",
    G: "#bd7a61",
    E: "#0a0403",
    O: "#e58b5c",
    P: "#c56d88",
    B: "#7da5dc",
  },
  parts: [...behind, ...clawdParts, ...inFront],
};

/** Fine, dim dots; a few of them swell and settle. */
function tone(x: number, y: number, t: number): number {
  const u = t / LOOP;
  const ix = Math.floor(x / 2);
  const iy = Math.floor(y / 2);
  if (hash2(ix, iy, 9) < 0.1) return 0.2 + 0.45 * twinkle(ix, iy, u, 5, 3);
  return 0.2;
}

export default scene({
  width: W, height: H, loop: LOOP, fps: FPS,
  bg: "#151515", ink: "#3a3a3a", dots: halftone(2),
  tone, cast,
});
