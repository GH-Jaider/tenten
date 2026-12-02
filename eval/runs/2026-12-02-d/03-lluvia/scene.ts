/**
 * Clawd under a striped umbrella in the rain. The drawings, the side rain,
 * the drips and the puddle splashes are in cast.json. Computed here: the
 * rain that lands ON the umbrella (it needs the canopy's outline) and the
 * dotted background, whose puddle ripples start where and when the
 * "splash-*" emitters of the cast burst.
 * Style: docs/refs/clawd-chispa.png.
 */
import { halftone, hash2, locate, orbit, scene, smoothstep, twinkle, type Cast, type Emit, type Part } from "#tenten";
import data from "./cast.json" with { type: "json" };

const base = data as unknown as Cast;
const LOOP = 4;
const GROUND = 102;
const where = locate(base, LOOP);

// Rain over the canopy: falls behind it (z -1) and dies inside its outline.
const canopy = base.parts.find((p) => p.name === "canopy") as Part;
const shape = canopy.frames.open;
const box = where("canopy", 0);
const S = box.w / shape[0].length;
const SLICES = 7;
const onCanopy: Emit[] = [];
for (let i = 0; i < SLICES; i++) {
  const x = Math.round(box.x + ((i + 0.5) * box.w) / SLICES);
  const col = Math.floor((x - box.x) / S);
  const top = box.y + S * shape.findIndex((row, r) => r > 0 && row[col] !== ".");
  const speed = 120;
  onCanopy.push({ name: `rain-top-${i}`, z: -1, emit: { from: [x + 4, -12], spread: 7, colors: ["W", "w"], count: 55, size: [1, 2],
    life: (top + 9 + 12) / speed, speed, angle: 186, seed: 20 + i } });
  onCanopy.push({ name: `spatter-${i}`, emit: { from: [x, top - 1], spread: 5, colors: ["W"], count: 14,
    life: 0.25, speed: [14, 30], angle: [-50, 50], gravity: 170, seed: 40 + i } });
}
const cast: Cast = { palette: base.palette, parts: [...onCanopy, ...base.parts] };

// Ripples: one per burst of each splash emitter.
const drops = base.parts.flatMap((p) => {
  if (!("emit" in p) || !p.name.startsWith("splash") || typeof p.emit.from === "string") return [];
  const [x, y] = p.emit.from;
  return (p.emit.burst ?? []).map((at) => ({ x, y, at }));
});
const PUDDLE = { x: 150, y: 116, rx: 36, ry: 10 };

function blob(x: number, y: number, cx: number, cy: number, rx: number, ry: number): number {
  const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
  return d > 1 ? 0 : 0.2 + 0.3 * smoothstep(0.5, 0.95, d);
}

function tone(ax: number, ay: number, t: number): number {
  const u = t / LOOP;
  const x = ax / 3;
  const y = ay / 3;
  if (ay >= GROUND) {
    const pd = Math.hypot((ax - PUDDLE.x) / PUDDLE.rx, (ay - PUDDLE.y) / PUDDLE.ry);
    if (pd < 1) {
      let v = pd > 0.8 ? 0.8 : 0.5;
      for (const d of drops) {
        const age = (((t - d.at) % LOOP) + LOOP) % LOOP;
        if (age > 1.3) continue;
        const r = 2 + age * 17;
        const dist = Math.hypot(ax - d.x, (ay - d.y) / 0.5);
        if (Math.abs(dist - r) < 2.6) v = Math.max(v, 1 - 0.5 * (age / 1.3));
        else if (dist < r - 2.6 && dist > r - 7) v = Math.min(v, 0.2);
      }
      return v;
    }
    return hash2(Math.floor(x), Math.floor(y), 3) < 0.06 ? 0.2 + 0.4 * twinkle(x, y, u, 5, 2) : 0.2;
  }
  const [sx] = orbit(u, 0.7);
  const [cx] = orbit(u, 1.5, 1);
  let v = 0;
  if (x > 5 && x < 8 && y > 22) v = 0.5; // trunk
  if (Math.abs(x - 4.5 - (26 - y) * 0.6) < 1 && y > 20 && y < 26) v = 0.5; // branch
  v = Math.max(v, blob(x + sx, y, 3, 15.5, 4.5, 3.6), blob(x + sx, y, 9.5, 16.5, 4.5, 4), blob(x + sx * 0.6, y, 0, 19, 3, 2.6));
  v = Math.max(v, blob(x + cx, y, 24, 5, 12, 4), blob(x + cx, y, 44, 4, 10, 3.4), blob(x + cx, y, 57, 8, 7, 3), blob(x + cx, y, 56, 22, 6, 2.4));
  return v;
}

export default scene({
  width: 192, height: 132, loop: LOOP, fps: 25,
  bg: "#181818", ink: "#9a9a9a", dots: halftone(3),
  tone, cast,
});
