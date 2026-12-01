/**
 * Clawd under an umbrella in the rain. Hand-drawn parts (Clawd, umbrella)
 * live in cast.json; the rain drops are computed here. Rain stops at the
 * canopy; a puddle in the foreground ripples where three drops land.
 * Compare against docs/refs/clawd-chispa.png.
 */
import { halftone, hash2, locate, orbit, scene, smoothstep, twinkle, type Cast, type Part } from "#tenten";
import base from "./cast.json" with { type: "json" };

const LOOP = 4;
const W = 148;
const H = 104;
const GROUND = 66; // art px
const SPEED = 160; // art px per second
const hand = base as unknown as Cast;

// where the umbrella rests (before its bob), from the data
const clawd = hand.parts.find((p) => p.name === "clawd")!;
const umb = hand.parts.find((p) => p.name === "umbrella")!;
const UX = clawd.at[0] + umb.at[0];
const UY = clawd.at[1] + umb.at[1];
const canopy = umb.frames.open;
const UW = canopy[0].length * 2;

/** y where a drop falling at x lands: canopy top, or null if it misses. */
function canopyTop(x: number): number | null {
  const c = Math.floor((x - UX) / 2);
  if (c < 0 || c >= canopy[0].length) return null;
  for (let r = 0; r < 9; r++) if (canopy[r][c] !== ".") return UY + r * 2;
  return null;
}

const DROP = {
  drop: ["..L..", "..L..", "..W..", "..W..", "..W..", "..W.."],
  s1: [".....", ".....", ".....", ".....", ".W.W.", "..W.."],
  s2: [".....", ".....", "W...W", ".....", ".....", "....."],
};

/** One drop: falls from above the canvas to landY, splashes, hides.
 *  `phase` and the span are in hundredths of a second. */
function drop(name: string, x: number, landY: number, repeat: number, phase: number): { part: Part; land: number } {
  const span = Math.round((LOOP / repeat) * 100);
  const fall = Math.round((landY / SPEED) * 100);
  const end: [number, number] = [0, landY];
  const at = (cs: number) => (((phase + cs) % span) + span) % span / 100;
  const keys = [
    { t: at(0), frame: "drop", at: [0, 0] as [number, number], ease: "hold" as const },
    { t: at(fall), frame: "s1", at: end, ease: "linear" as const },
    { t: at(fall + 8), frame: "s2", at: end, ease: "hold" as const },
    { t: at(fall + 16), frame: "none", at: end, ease: "hold" as const },
  ].sort((a, b) => a.t - b.t);
  return { part: { name, at: [x - 2, -6], frames: DROP, keys, repeat }, land: at(fall) };
}

const drops: Part[] = [];
// rain on the ground, left and right of the umbrella
for (let i = 0; i < 40; i++) {
  const left = i % 2 === 0;
  const x = left ? 3 + Math.floor(hash2(i, 1, 7) * (UX - 6)) : UX + UW + 3 + Math.floor(hash2(i, 1, 7) * (W - UX - UW - 6));
  const y = GROUND + 4 + Math.floor(hash2(i, 2, 7) * (H - GROUND - 6));
  drops.push(drop(`rain-${i}`, x, y, i % 3 === 0 ? 2 : 4, Math.floor(hash2(i, 3, 7) * 100)).part);
}
// rain that hits the canopy
for (let i = 0; i < 14; i++) {
  const x = UX + 3 + Math.floor(((i + hash2(i, 4, 7) * 0.8) / 14) * (UW - 6));
  const y = canopyTop(x);
  if (y === null) continue;
  drops.push(drop(`roof-${i}`, x, y + 1, i % 2 ? 5 : 4, Math.floor(hash2(i, 5, 7) * 80)).part);
}
// the three drops that make the puddle ripple (tone reads the same numbers)
const PUDDLE = { x: 40, y: 88, rx: 36, ry: 10 };
const RIPPLE_SPAN = 2;
const RIPPLE_LIFE = 1.5;
const ripples = [
  { x: 13, y: 87, phase: 0 },
  { x: 29, y: 92, phase: 70 },
  { x: 35, y: 84, phase: 135 },
].map((r, i) => {
  const d = drop(`plop-${i}`, r.x, r.y, LOOP / RIPPLE_SPAN, r.phase);
  drops.push(d.part);
  return { x: r.x, y: r.y, land: d.land };
});

const full: Cast = {
  palette: { ...hand.palette, W: "#e4f0f8", L: "#7f98ab" },
  parts: [...hand.parts, ...drops],
};
const where = locate(full, LOOP);

/** A soft-edged blob: faint inside, bold at the rim, nothing outside. */
function blob(x: number, y: number, cx: number, cy: number, rx: number, ry: number): number {
  const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
  return d > 1 ? 0 : 0.2 + 0.3 * smoothstep(0.5, 0.95, d);
}

function tone(ax: number, ay: number, t: number): number {
  const u = t / LOOP;
  const x = ax / 2;
  const y = ay / 2;
  if (ay > GROUND) {
    const pd = Math.hypot((ax - PUDDLE.x) / PUDDLE.rx, (ay - PUDDLE.y) / PUDDLE.ry);
    if (pd < 1) {
      // the puddle: dark water, a bright rim, rings spreading from each plop
      let v = pd > 0.8 ? 0.6 : 0;
      for (const r of ripples) {
        const age = (((t - r.land) % RIPPLE_SPAN) + RIPPLE_SPAN) % RIPPLE_SPAN;
        if (age > RIPPLE_LIFE) continue;
        const ph = age / RIPPLE_LIFE;
        const d = Math.hypot(ax - r.x, (ay - r.y) * 2.4);
        if (Math.abs(d - (2 + ph * 26)) < 2.4) v = Math.max(v, 0.25 + 0.6 * (1 - ph));
      }
      return v;
    }
    // ground: an even carpet; where rain reaches it, dots swell and settle
    const ux = where("umbrella", t).x;
    const dry = ax > ux + 4 && ax < ux + UW - 4;
    if (!dry && hash2(Math.floor(x), Math.floor(y), 3) < 0.14) return 0.2 + 0.5 * twinkle(x, y, u, 5, 3);
    return 0.2;
  }
  // rain clouds drifting along the top
  const [cx] = orbit(u, 1.5);
  return Math.max(
    blob(x + cx, y, 14, 4, 13, 4.5),
    blob(x + cx, y, 38, 2.5, 14, 4),
    blob(x - cx, y, 60, 5, 12, 4.5),
    blob(x - cx, y, 30, 7, 8, 2.5),
  );
}

export default scene({
  width: W, height: H, loop: LOOP, fps: 12.5,
  bg: "#181818", ink: "#9a9a9a", dots: halftone(2),
  tone, cast: full,
});
