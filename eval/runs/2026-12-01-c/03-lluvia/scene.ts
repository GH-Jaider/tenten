/**
 * Clawd under a (slowly spinning) umbrella in the rain. The rain is drawn
 * with the background dots: streaks fall down the dot columns, stop on the
 * canopy (found with `locate`, profile read from the umbrella drawing) and
 * land on the ground, where they splash or ripple the puddles.
 * Style: docs/refs/clawd-chispa.png.
 */
import { halftone, hash2, locate, orbit, scene, smoothstep, twinkle, type Cast } from "#tenten";
import data from "./cast.json" with { type: "json" };

const cast = data as unknown as Cast;
const W = 140;
const H = 96;
const LOOP = 4;
const GROUND = 68;
const SPEED = 130; // art px per second
const START = -8;
const TAIL = 11;

const where = locate(cast, LOOP);

/** Canopy profile: for each drawing column, the first row that has paint. */
const umbrella = cast.parts.find((p) => p.name === "umbrella")!;
const canopy = Object.values(umbrella.frames)[0];
const topRow: number[] = [...canopy[0]].map((_, c) => canopy.findIndex((row) => row[c] !== "."));

const PUDDLES = [
  { cx: 116, cy: 82, rx: 22, ry: 9 },
  { cx: 16, cy: 80, rx: 13, ry: 6 },
];
const inPuddle = (x: number, y: number): number => {
  let best = 9;
  for (const p of PUDDLES) best = Math.min(best, Math.hypot((x - p.cx) / p.rx, (y - p.cy) / p.ry));
  return best;
};

interface Drop { x: number; period: number; phase: number; land: number; wet: boolean }
const drops: (Drop | null)[] = [];
for (let i = 0; i < W / 2; i++) {
  const x = 2 * i + 1;
  if (hash2(i, 0, 11) < 0.1) { drops.push(null); continue; }
  let land = 2 * Math.floor((GROUND + 2 + hash2(i, 1, 11) * (H - GROUND - 4)) / 2) + 1;
  let wet = inPuddle(x, land) < 0.75;
  for (const p of PUDDLES) {
    // columns over a puddle land in it
    if (!wet && Math.abs(x - p.cx) < p.rx * 0.7) { land = 2 * Math.floor((p.cy + (hash2(i, 2, 11) - 0.5) * p.ry * 0.6) / 2) + 1; wet = true; }
  }
  const period = wet || hash2(i, 3, 11) < 0.4 ? LOOP / 3 : LOOP / 4;
  drops.push({ x, period, phase: hash2(i, 4, 11) * period, land, wet });
}
const ripplers = drops.filter((d): d is Drop => !!d && d.wet);

function blob(x: number, y: number, cx: number, cy: number, rx: number, ry: number): number {
  const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
  return d > 1 ? 0 : 0.2 + 0.3 * smoothstep(0.5, 0.95, d);
}

function tone(x: number, y: number, t: number): number {
  const u = t / LOOP;
  let v = 0;

  // where the rain stops in this column: the canopy, or nowhere
  const um = where("umbrella", t);
  const scale = um.w / topRow.length;
  const c = Math.floor((x - um.x) / scale);
  const row = c >= 0 && c < topRow.length ? topRow[c] : -1;
  const sheltered = row >= 0;
  const roof = sheltered ? um.y + row * scale : Infinity;

  if (y > GROUND) {
    const d = inPuddle(x, y);
    if (d < 1) {
      v = d > 0.8 ? 0.6 : 0; // a still, dark puddle with a rim
      if (d <= 0.8) {
        for (const r of ripplers) {
          const age = (((t + r.phase) % r.period) + r.period) % r.period - (r.land - START) / SPEED;
          if (age <= 0 || age > 0.55) continue;
          const dist = Math.hypot(x - r.x, (y - r.land) / 0.45);
          if (Math.abs(dist - (1 + 22 * age)) < 1.3) v = Math.max(v, 0.85 - age);
        }
      }
    } else {
      v = hash2(Math.floor(x / 2), Math.floor(y / 2), 3) < 0.05 ? 0.2 + 0.3 * twinkle(x / 2, y / 2, u, 5, 2) : 0.2;
    }
  } else {
    const [cx] = orbit(u, 3);
    v = Math.max(blob(x + cx, y, 28, 3, 30, 8), blob(x + cx, y, 82, 1, 34, 9), blob(x - cx, y, 128, 4, 24, 8));
  }

  // the rain
  const drop = drops[Math.floor(x / 2)];
  if (drop) {
    const tau = (((t + drop.phase) % drop.period) + drop.period) % drop.period;
    const head = START + SPEED * tau;
    const end = sheltered ? roof - 1 : drop.land;
    if (y <= end && y <= head && y > head - TAIL && head - TAIL < end) {
      v = Math.max(v, 0.3 + 0.45 * (1 - (head - y) / TAIL));
    }
    // a splash where it stops (canopy or dry ground)
    const age = tau - (end - START) / SPEED;
    if (age > 0 && age < 0.24 && (sheltered || !drop.wet) && Math.abs(y - (sheltered ? roof - 1 : drop.land)) < 1) v = Math.max(v, 0.8);
  }
  // side dots of a ground splash
  if (y > GROUND) {
    for (const side of [-1, 1]) {
      const n = drops[Math.floor(x / 2) + side];
      if (!n || n.wet || Math.abs(y - n.land) >= 1) continue;
      const nc = Math.floor((n.x - um.x) / scale);
      if (nc >= 0 && nc < topRow.length && topRow[nc] >= 0) continue;
      const age = (((t + n.phase) % n.period) + n.period) % n.period - (n.land - START) / SPEED;
      if (age > 0.08 && age < 0.32) v = Math.max(v, 0.55);
    }
  }
  return v;
}

export default scene({
  width: W, height: H, loop: LOOP, fps: 12.5,
  bg: "#181818", ink: "#9a9a9a", dots: halftone(2),
  tone, cast,
});
