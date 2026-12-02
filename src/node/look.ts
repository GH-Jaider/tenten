/**
 * `tenten look`: the agent's eyes. One PNG that answers, at a glance:
 *   - what does a frame look like, next to the reference?
 *   - what moves in the background? (motion map: brighter = changes more)
 *   - how does the cast move? (strip of frames; the tint is where it just was)
 * plus a few lines of text for what an image cannot say.
 */
import { readFileSync } from "node:fs";
import { frameCount, INK_LEVELS, isEmit, isLine, isSprite, pose, render, toRGBA, type Scene } from "../core/index.ts";
import { decodePng, encodePng } from "./png.ts";

export interface LookOpts {
  /** Reference image to put beside the frame. */
  ref?: string;
  /** Aim the strip and the detail: a part name (with what rides on it) or a
   *  region "x,y,w,h" in art pixels. Default: the whole cast. */
  focus?: string;
  /** Time of the still frame and the detail (default 0). */
  at?: number;
  /** Strip: how many frames, over which seconds (default: 8 over the loop). */
  n?: number;
  from?: number;
  to?: number;
}

interface Image {
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
}

const GAP = 8;
const TRAIL = [150, 70, 200];

function still(s: Scene, t: number, scale: number): Image {
  const f = render(s, t, scale);
  return { width: f.width, height: f.height, rgba: toRGBA(f) };
}

function crop(img: Image, x: number, y: number, w: number, h: number): Image {
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let r = 0; r < h; r++) rgba.set(img.rgba.subarray(((y + r) * img.width + x) * 4, ((y + r) * img.width + x + w) * 4), r * w * 4);
  return { width: w, height: h, rgba };
}

/** Box-filter resize to fit inside w × h, keeping proportions. */
function fit(img: Image, w: number, h: number): Image {
  const k = Math.min(w / img.width, h / img.height);
  const W = Math.max(1, Math.round(img.width * k));
  const H = Math.max(1, Math.round(img.height * k));
  const rgba = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) {
    const y0 = Math.floor(y / k);
    const y1 = Math.max(y0 + 1, Math.min(img.height, Math.floor((y + 1) / k)));
    for (let x = 0; x < W; x++) {
      const x0 = Math.floor(x / k);
      const x1 = Math.max(x0 + 1, Math.min(img.width, Math.floor((x + 1) / k)));
      let r = 0, g = 0, b = 0;
      for (let yy = y0; yy < y1; yy++) {
        for (let xx = x0; xx < x1; xx++) {
          const o = (yy * img.width + xx) * 4;
          r += img.rgba[o];
          g += img.rgba[o + 1];
          b += img.rgba[o + 2];
        }
      }
      const n = (y1 - y0) * (x1 - x0);
      rgba.set([r / n, g / n, b / n, 255], (y * W + x) * 4);
    }
  }
  return { width: W, height: H, rgba };
}

/** How often each pixel of the background changes over the loop. */
function motionMap(s: Scene, samples: number): { img: Image; changed: number } {
  let prev = render(s, 0, PANEL, "tone").pixels;
  const count = new Uint8Array(prev.length);
  for (let k = 1; k <= samples; k++) {
    const cur = render(s, (s.loop * k) / samples, PANEL, "tone").pixels;
    for (let i = 0; i < cur.length; i++) if ((cur[i] > 1) !== (prev[i] > 1)) count[i]++;
    prev = cur;
  }
  const rgba = new Uint8ClampedArray(count.length * 4);
  let changed = 0;
  for (let i = 0; i < count.length; i++) {
    if (count[i]) changed++;
    const v = count[i] ? 70 + Math.min(185, count[i] * 46) : 14;
    rgba.set([v, v, v, 255], i * 4);
  }
  return { img: { width: s.width * PANEL, height: s.height * PANEL, rgba }, changed: changed / count.length };
}

type Box = [x: number, y: number, w: number, h: number];

/** The painted part of a drawing, in drawing pixels: a canvas-sized drawing
 *  that holds one thin line should not make everything look far away. */
const inked = new WeakMap<string[], Box>();
function ink(rows: string[]): Box {
  let box = inked.get(rows);
  if (!box) {
    let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === ".") continue;
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
    });
    box = x1 < 0 ? [0, 0, 0, 0] : [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
    inked.set(rows, box);
  }
  return box;
}

/** A part and its ancestors, nearest first. */
function lineage(s: Scene, name: string): string[] {
  const out: string[] = [];
  for (let n: string | undefined = name; n; ) {
    const p = s.cast.parts.find((q) => q.name === n);
    if (!p) break;
    out.push(p.name);
    n = isSprite(p) ? p.parent?.split(".")[0] : undefined;
  }
  return out;
}

/** Where the cast goes over the loop, in art pixels, and what each part does.
 *  `focus` narrows the box to one part and whatever rides on it. */
function castReport(s: Scene, focus?: string): { box: Box | null; lines: string[] } {
  const inFocus = (name: string): boolean => !focus || lineage(s, name).includes(focus);
  if (focus && !s.cast.parts.some((p) => p.name === focus)) {
    throw new Error(`look: --focus "${focus}" is not a part. Parts: ${s.cast.parts.map((p) => p.name).join(", ")}. Or give a region as x,y,w,h in art pixels`);
  }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const seen = new Map<string, { xs: Set<number>; ys: Set<number>; frames: Set<string[] | null>; last?: [number, number]; step: number }>();
  const emitters = new Map(s.cast.parts.filter(isEmit).map((p) => [p.name, { on: 0, emit: p.emit }]));
  for (let i = 0; i < frameCount(s); i++) {
    for (const p of pose(s.cast, i / s.fps, s.loop)) {
      const em = emitters.get(p.part.name);
      if (em) {
        if (p.frame) em.on++;
        // particles fly far: they only stretch the box when asked for by name
        if (p.frame && focus === p.part.name) {
          x0 = Math.min(x0, p.x);
          y0 = Math.min(y0, p.y);
          x1 = Math.max(x1, p.x + p.w);
          y1 = Math.max(y1, p.y + p.h);
        }
        continue;
      }
      let e = seen.get(p.part.name);
      if (!e) seen.set(p.part.name, (e = { xs: new Set(), ys: new Set(), frames: new Set(), step: 0 }));
      e.xs.add(p.x);
      e.ys.add(p.y);
      e.frames.add(p.frame);
      // biggest move between two frames while visible (the loop seam included)
      if (p.frame && e.last) e.step = Math.max(e.step, Math.abs(p.x - e.last[0]), Math.abs(p.y - e.last[1]));
      e.last = p.frame ? [p.x, p.y] : undefined;
      if (!p.frame || !inFocus(p.part.name)) continue;
      const [ix, iy, iw, ih] = ink(p.frame);
      if (!iw) continue;
      const rock = Math.ceil(p.part.rock?.amp ?? 0);
      const left = p.x + ix * p.scale;
      x0 = Math.min(x0, left);
      y0 = Math.min(y0, p.y + iy * p.scale - rock);
      x1 = Math.max(x1, left + iw * p.scale);
      y1 = Math.max(y1, p.y + (iy + ih) * p.scale + rock);
    }
  }
  const span = (v: Set<number>) => Math.max(...v) - Math.min(...v);
  // parts named alike (drop-1, drop-2…) share one line
  const groups = new Map<string, string[]>();
  for (const name of seen.keys()) {
    const stem = name.replace(/[-_ ]?\d+$/, "");
    groups.set(stem, [...(groups.get(stem) ?? []), name]);
  }
  const lines: string[] = [];
  let moving = 0;
  for (const [stem, names] of groups) {
    const es = names.map((n) => seen.get(n)!);
    const dx = Math.max(...es.map((e) => span(e.xs)));
    const dy = Math.max(...es.map((e) => span(e.ys)));
    const drawings = Math.max(...es.map((e) => e.frames.size));
    const found = s.cast.parts.find((p) => p.name === names[0])!;
    const part = isSprite(found) ? found : { rock: undefined };
    if (dx || dy || drawings > 1 || part.rock) moving++;
    const label = names.length > 1 ? `${stem}* ×${names.length}` : names[0];
    const bits = dx || dy ? [`travels ${dx} across, ${dy} up/down`] : ["stays put"];
    if (drawings > 1) bits.push(`${drawings} drawings`);
    const step = Math.max(...es.map((e) => e.step));
    if (step > 4) bits.push(`biggest step ${step} px in one frame (fine for a hold or a fast fall)`);
    if (part.rock) bits.push(`rocks ±${part.rock.amp}`);
    lines.push(`  ${label.padEnd(14)} ${bits.join(", ")}`);
  }
  for (const [name, { on, emit }] of emitters) {
    if (on) moving++;
    const share = Math.round((100 * on) / frameCount(s));
    lines.push(`  ${name.padEnd(14)} particles: ${emit.count} per ${emit.burst ? "burst" : "loop"}, living ${typeof emit.life === "number" ? emit.life : emit.life.join("–")}s, on screen ${share}% of the loop${on ? "" : " (none ever show: is the source hidden, or `life` too short?)"}`);
  }
  lines.push(...holds(s));
  if (seen.size && !moving) lines.push("  ← nothing in the cast moves: add moves (jump, go, swing…), keys, a sway or a rock");
  if (x0 === Infinity) return { box: null, lines };
  const pad = focus ? 4 : 8;
  x0 = Math.max(0, x0 - pad);
  y0 = Math.max(0, y0 - pad);
  x1 = Math.min(s.width, x1 + pad);
  y1 = Math.min(s.height, y1 + pad);
  return { box: [x0, y0, x1 - x0, y1 - y0], lines };
}

/** Things that break a body: a part that touches its parent in some frames
 *  and floats free of it in others, and a straight line (a stick, a rod)
 *  whose length changes. */
function holds(s: Scene): string[] {
  const out: string[] = [];
  const n = frameCount(s);
  const gaps = new Map<string, { touch: number; worst: number; when: number }>();
  const spans = new Map<string, { min: number; max: number }>();
  const straight = new Set(s.cast.parts.filter((p) => isLine(p) && p.line.sag === undefined && p.line.length === undefined).map((p) => p.name));
  const box = (p: { x: number; y: number; scale: number; frame: string[] | null }): Box | null => {
    if (!p.frame) return null;
    const [ix, iy, iw, ih] = ink(p.frame);
    return iw ? [p.x + ix * p.scale, p.y + iy * p.scale, iw * p.scale, ih * p.scale] : null;
  };
  for (let i = 0; i < n; i++) {
    const posed = pose(s.cast, i / s.fps, s.loop);
    const byName = new Map(posed.map((p) => [p.part.name, p]));
    for (const p of posed) {
      const src = s.cast.parts.find((q) => q.name === p.part.name)!;
      if (isLine(src)) {
        if (!straight.has(src.name) || !p.frame) continue;
        const len = Math.round(Math.hypot(p.w - (src.line.width ?? 1), p.h - (src.line.width ?? 1)));
        const e = spans.get(src.name) ?? { min: Infinity, max: 0 };
        spans.set(src.name, { min: Math.min(e.min, len), max: Math.max(e.max, len) });
        continue;
      }
      if (!isSprite(src) || !src.parent) continue;
      const parent = byName.get(src.parent.split(".")[0]);
      const a = box(p);
      const b = parent && box(parent);
      if (!a || !b) continue;
      const gap = Math.max(a[0] - (b[0] + b[2]), b[0] - (a[0] + a[2]), a[1] - (b[1] + b[3]), b[1] - (a[1] + a[3]), 0);
      const e = gaps.get(src.name) ?? { touch: 0, worst: 0, when: 0 };
      if (gap === 0) e.touch++;
      else if (gap > e.worst) Object.assign(e, { worst: gap, when: i / s.fps });
      gaps.set(src.name, e);
    }
  }
  for (const [name, e] of gaps) {
    if (e.touch && e.worst) out.push(`  ← ${name} comes off its parent: ${e.worst} px of air at ${+e.when.toFixed(2)}s. A limb stays joined: move it less, or draw longer reaching drawings`);
  }
  for (const [name, e] of spans) {
    if (e.max - e.min > Math.max(2, e.max * 0.15)) out.push(`  ← ${name} is ${e.min} px long at one moment and ${e.max} at another. A stick does not stretch: move its far end with a "swing" (a fixed \`length\` from the hand) instead of free keys`);
  }
  return out;
}

/** Frames around the cast, each tinted where the cast was a moment before. */
function strip(s: Scene, box: Box, n: number, from: number, to: number, width: number): Image {
  // as large as fits: the full width, but no taller than a panel
  const scale = Math.max(1, Math.min(Math.floor((width - (n - 1) * GAP) / n / box[2]), Math.floor(420 / box[3])));
  const [cx, cy, cw, ch] = box.map((v) => v * scale);
  // a wide cast on a wide canvas does not fit n across even at 1×: wrap
  const perRow = Math.max(1, Math.min(n, Math.floor((width + GAP) / (cw + GAP))));
  const rows = Math.ceil(n / perRow);
  const height = rows * ch + (rows - 1) * GAP;
  const out: Image = { width, height, rgba: new Uint8ClampedArray(width * height * 4).fill(255) };
  const dt = (to - from) / n;
  for (let k = 0; k < n; k++) {
    const t = from + dt * k;
    const cell = crop(still(s, t, scale), cx, cy, cw, ch);
    const full = { width: s.width * scale, height: s.height * scale };
    const now = crop({ ...full, rgba: maskOf(s, t, scale) }, cx, cy, cw, ch).rgba;
    for (const back of [dt, dt / 2]) {
      const was = crop({ ...full, rgba: maskOf(s, t - back, scale) }, cx, cy, cw, ch).rgba;
      for (let i = 0; i < was.length; i += 4) if (was[i] && !now[i]) cell.rgba.set(TRAIL, i);
    }
    paste(out, cell, (k % perRow) * (cw + GAP), Math.floor(k / perRow) * (ch + GAP));
  }
  return out;
}

function maskOf(s: Scene, t: number, scale: number): Uint8ClampedArray {
  const px = render(s, ((t % s.loop) + s.loop) % s.loop, scale, "cast").pixels;
  const rgba = new Uint8ClampedArray(px.length * 4);
  for (let i = 0; i < px.length; i++) if (px[i] >= INK_LEVELS) rgba[i * 4] = 255;
  return rgba;
}

function paste(dst: Image, src: Image, dx: number, dy: number): void {
  const w = Math.min(src.width, dst.width - dx);
  if (w <= 0) return;
  for (let y = 0; y < Math.min(src.height, dst.height - dy); y++) {
    dst.rgba.set(src.rgba.subarray(y * src.width * 4, (y * src.width + w) * 4), ((dy + y) * dst.width + dx) * 4);
  }
}

/** Output px per art px in the overview panels: about 768 px wide each. */
let PANEL = 2;

export function look(s: Scene, opts: LookOpts = {}): { png: Buffer; notes: string[] } {
  PANEL = Math.max(1, Math.round(768 / s.width));
  const pw = s.width * PANEL;
  const ph = s.height * PANEL;
  const W = pw * 2 + GAP;
  const motion = s.tone ? motionMap(s, 16) : null;
  const region = opts.focus?.split(",").map(Number);
  const isRegion = region?.length === 4 && region.every(Number.isFinite);
  const cast = castReport(s, isRegion ? undefined : opts.focus);
  if (isRegion) {
    const x = Math.max(0, Math.min(s.width - 1, Math.round(region![0])));
    const y = Math.max(0, Math.min(s.height - 1, Math.round(region![1])));
    cast.box = [x, y, Math.max(1, Math.min(s.width - x, Math.round(region![2]))), Math.max(1, Math.min(s.height - y, Math.round(region![3])))];
  }
  const panels: Image[] = [still(s, opts.at ?? 0, PANEL)];
  if (opts.ref) panels.push(fit(decodePng(readFileSync(opts.ref)), pw, ph));
  if (motion) panels.push(motion.img);
  // detail at 2× the panel scale, centered on the cast (or the canvas)
  const zw = Math.ceil(s.width / 2);
  const zh = Math.ceil(s.height / 2);
  const zx = Math.round(Math.max(0, Math.min(s.width - zw, cast.box ? cast.box[0] + cast.box[2] / 2 - zw / 2 : zw / 2)));
  const zy = Math.round(Math.max(0, Math.min(s.height - zh, cast.box ? cast.box[1] + cast.box[3] / 2 - zh / 2 : zh / 2)));
  const D = PANEL * 2;
  panels.push(crop(still(s, opts.at ?? 0, D), zx * D, zy * D, zw * D, zh * D));
  let stripScene = s;
  if (opts.focus && !isRegion) {
    const keep = new Set(lineage(s, opts.focus));
    for (const p of s.cast.parts) if (lineage(s, p.name).includes(opts.focus)) keep.add(p.name);
    stripScene = { ...s, cast: { ...s.cast, parts: s.cast.parts.filter((p) => keep.has(p.name)) } };
  }
  const band = cast.box ? strip(stripScene, cast.box, opts.n ?? 8, opts.from ?? 0, opts.to ?? s.loop, W) : null;
  const rows = Math.ceil(panels.length / 2);
  const H = rows * (ph + GAP) + (band ? band.height : -GAP);
  const sheet: Image = { width: W, height: H, rgba: new Uint8ClampedArray(W * H * 4).fill(255) };
  panels.forEach((p, i) => paste(sheet, p, (i % 2) * (pw + GAP), Math.floor(i / 2) * (ph + GAP)));
  if (band) paste(sheet, band, 0, rows * (ph + GAP));

  const pct = motion ? Math.round(motion.changed * 100) : 0;
  const at = opts.at ?? 0;
  const names = [`frame at ${at}s`, ...(opts.ref ? ["reference"] : []), ...(motion ? ["background motion (brighter = changes more often)"] : []), `detail ×2 at ${at}s`];
  const notes = [
    `${s.width}×${s.height} art px, ${s.loop}s loop, ${frameCount(s)} frames at ${s.fps} fps`,
    `panels, left to right, top to bottom: ${names.join(" | ")}`,
    ...(band ? [`bottom strip, at ${Array.from({ length: opts.n ?? 8 }, (_, k) => +((opts.from ?? 0) + (((opts.to ?? s.loop) - (opts.from ?? 0)) * k) / (opts.n ?? 8)).toFixed(2)).join(", ")}s: around ${opts.focus ?? "the cast"}${opts.focus && !isRegion ? " (other parts left out)" : ""}; purple = where it was one tile earlier`] : []),
    motion
      ? `background: ${pct}% of it changes over the loop${pct < 2 ? "   ← almost still; fine if the reference is that quiet, otherwise make the tone depend on t" : ""}`
      : "background: none (no tone)",
    "parts:",
    ...cast.lines,
  ];
  return { png: encodePng(W, H, sheet.rgba), notes };
}
