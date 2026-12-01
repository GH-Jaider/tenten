/**
 * A cast is DATA: the sprites, the parts and their motion keys. It is what a
 * human retouches (the Studio edits this JSON directly) and it never
 * contains code.
 *
 * A character is parts. Each part has drawings (frames) and motion: a
 * timeline of keys in seconds, plus sway and rock for what never stops.
 * Every motion is a function of time that moves by whole art pixels.
 */
import { parseHex, type Frame, type RGB } from "./frame.ts";

export type Ease = "linear" | "in" | "out" | "inout" | "hold";

/** "At second t, show this drawing, be at this offset." Drawing and position
 *  are two separate tracks written in one list: a key with only `frame`
 *  changes the drawing and does not disturb a glide in progress, a key with
 *  only `at` moves without changing the drawing. Both tracks wrap around the
 *  loop: before its first key a track holds the value of its last one. */
export interface Key {
  /** Seconds from the start of the loop (or of each repeat). A key on a
   *  frame's exact time applies from that frame on. */
  t: number;
  /** Drawing to show from here on. "none" hides the part. */
  frame?: string;
  /** Offset from the part's `at`, in art pixels whatever the part's scale:
   *  a big character still moves one fine pixel at a time. The part glides
   *  here from the previous key that has an `at`. */
  at?: [number, number];
  /** Quarter turns clockwise from here on: 0, 1, 2 or 3. */
  turn?: number;
  /** How it gets to this `at`: "linear" (default), "in" (starts slow: a
   *  fall), "out" (ends slow: a throw), "inout", or "hold" (stay where it
   *  was until this very moment, then jump here). */
  ease?: Ease;
}

export interface Part {
  name: string;
  /** Position follows this part (and inherits its rocking). "can" hangs it
   *  from the parent's corner, "can.spout" from one of its anchors. */
  parent?: string;
  /** Top-left corner: in art pixels on the canvas, or, with a parent, in the
   *  parent's drawing pixels from the parent's corner. */
  at: [number, number];
  /** Drawings: rows of palette keys, "." is transparent. All the drawings of
   *  a part share one size. */
  frames: Record<string, string[]>;
  /** Art pixels per drawing pixel. 2 draws the part double size. Default:
   *  the parent's scale (1 without a parent), so a scale on the root part
   *  enlarges the whole character. Only drawings are enlarged: key offsets,
   *  sway and rock always count in art pixels, so a big character still
   *  moves and breathes one fine pixel at a time. That is what makes motion
   *  smooth: a fine canvas, a scaled character. */
  scale?: number;
  /** Mirror the drawings left to right. */
  flip?: boolean;
  /** Quarter turns clockwise: 1 lays the part on its side, 2 is upside
   *  down. The top-left corner stays where `at` puts it. Keys can change it. */
  turn?: number;
  /** Layer: any number, higher is in front (default 0; ties keep list
   *  order). It applies to this part only, not to what rides on it. Lets a
   *  held thing sit behind its holder. */
  z?: number;
  /** Named points on the drawing, in drawing pixels: { "hand": [15, 7] }, or
   *  one point per drawing when it moves with the pose:
   *  { "spout": { "level": [11, 8], "pour": [13, 12] } }.
   *  Children, lines and `locate` find them as "part.hand". */
  anchors?: Record<string, [number, number] | Record<string, [number, number]>>;
  /** The timeline: what this part does and when. After the last key it
   *  glides back to the first, so the loop closes. */
  keys?: Key[];
  /** Play `keys` this many times per loop (default 1): 4 turns a 2-second
   *  loop of keys into something that happens every half second. */
  repeat?: number;
  /** Start the keys this many seconds late. Twenty drops share one list of
   *  keys and differ only in `delay`. */
  delay?: number;
  /** Slide back and forth along an axis by `amp` art pixels each way. */
  sway?: { axis: "x" | "y"; amp: number; period: number; phase?: number }[];
  /** Rock like a boat: the ends go up and down by `amp` around the middle. */
  rock?: { amp: number; period: number; phase?: number };
}

/** A line drawn between two points that may both be moving: a fishing line
 *  from a rod tip to a float, a rod from a hand to its tip, a leash, a rope. */
export interface Line {
  name: string;
  line: {
    /** Where it starts and ends: "part" (its corner) or "part.anchor". */
    from: string;
    to: string;
    /** Palette key. */
    color: string;
    /** Thickness in art pixels (default 1). */
    width?: number;
    /** How far the middle hangs below a straight line, in art pixels. */
    sag?: number;
    /** Instead of `sag`: the length of the string. It hangs slack when the
     *  ends are close and pulls taut when they are `length` apart. */
    length?: number;
  };
  z?: number;
}

export interface Cast {
  palette: Record<string, string>;
  /** Drawn in order: later parts cover earlier ones. */
  parts: (Part | Line)[];
}

export const isLine = (p: Part | Line): p is Line => "line" in p;

export interface Posed {
  part: Part;
  /** The drawing as it is painted (already mirrored and turned); null while
   *  the part is hidden. */
  frame: string[] | null;
  frameName: string | null;
  turn: number;
  /** Size in art pixels (drawing size × scale). */
  w: number;
  h: number;
  scale: number;
  x: number;
  y: number;
  /** Own rocking: each column shifts by round(k · (x − pivot)). */
  shear?: { pivot: number; k: number };
  /** Rocking of the ancestors, already folded into y for this part (it rides
   *  rigidly) and kept so its own children can ride too. */
  shears: { pivot: number; k: number }[];
}

const TAU = 2 * Math.PI;

function fail(part: string, what: string, fix: string): never {
  throw new Error(`cast: part "${part}": ${what}. ${fix}`);
}

/** Checks a cast once, with errors that say what, where and how to fix. */
export function checkCast(cast: Cast, loop: number): void {
  const seen = new Set<string>();
  const loops = (name: string, what: string, period: number) => {
    const n = loop / period;
    if (!(period > 0) || Math.abs(n - Math.round(n)) > 1e-3) {
      const k = Math.max(1, Math.round(n));
      fail(
        name,
        `${what} period ${period}s does not fit the ${loop}s loop`,
        `Use ${+(loop / k).toFixed(4)} (${k} per loop) or ${+(loop / (k + 1)).toFixed(4)} (${k + 1} per loop)`,
      );
    }
  };
  const anchorsOf = new Map<string, string[]>();
  const point = (owner: string, what: string, ref: string) => {
    const [name, anchor] = ref.split(".");
    if (!seen.has(name)) fail(owner, `${what} "${ref}": no part "${name}" is defined above it`, `Known parts: ${[...seen].join(", ") || "none"}`);
    if (anchor !== undefined && !anchorsOf.get(name)!.includes(anchor)) {
      fail(owner, `${what} "${ref}": part "${name}" has no anchor "${anchor}"`, `Its anchors: ${anchorsOf.get(name)!.join(", ") || "none; add \"anchors\": { \"" + anchor + "\": [x, y] } to it"}`);
    }
  };
  for (const p of cast.parts) {
    if (seen.has(p.name)) fail(p.name, "name used twice", "Rename one of them");
    if (p.name.includes(".")) fail(p.name, "has a dot in its name", "Dots are for anchors (part.anchor); use a dash");
    if (isLine(p)) {
      point(p.name, "line from", p.line.from);
      point(p.name, "line to", p.line.to);
      if (!(p.line.color in cast.palette)) fail(p.name, `line color "${p.line.color}" is not in the palette`, `Palette keys: ${Object.keys(cast.palette).join(" ")}`);
      seen.add(p.name);
      anchorsOf.set(p.name, []);
      continue;
    }
    if (p.parent !== undefined) point(p.name, "parent", p.parent);
    seen.add(p.name);
    anchorsOf.set(p.name, Object.keys(p.anchors ?? {}));
    const names = Object.keys(p.frames);
    if (names.length === 0) fail(p.name, "has no frames", "Add at least one drawing");
    const w = p.frames[names[0]][0]?.length ?? 0;
    const h = p.frames[names[0]].length;
    for (const f of names) {
      const rows = p.frames[f];
      if (rows.length !== h) fail(p.name, `frame "${f}" has ${rows.length} rows, "${names[0]}" has ${h}`, "All frames of a part share one size");
      rows.forEach((row, y) => {
        if (row.length !== w) fail(p.name, `frame "${f}" row ${y} is ${row.length} wide, expected ${w}`, `Row is "${row}"`);
        for (const ch of row) {
          if (ch !== "." && !(ch in cast.palette)) {
            fail(p.name, `frame "${f}" row ${y} uses "${ch}", which is not in the palette`, `Palette keys: ${Object.keys(cast.palette).join(" ")}`);
          }
        }
      });
    }
    if ("cycle" in p) fail(p.name, "uses `cycle`, which no longer exists", "Use `keys` (seconds) with `repeat`; see docs/AGENT.md");
    if (p.scale !== undefined && !(Number.isInteger(p.scale) && p.scale >= 1)) fail(p.name, `scale ${p.scale} is not a whole number ≥ 1`, "Use 1, 2, 3…");
    if (p.repeat !== undefined && !(Number.isInteger(p.repeat) && p.repeat >= 1)) fail(p.name, `repeat ${p.repeat} is not a whole number ≥ 1`, "It is how many times the keys play per loop");
    const span = loop / (p.repeat ?? 1);
    for (const v of [p.turn, ...(p.keys ?? []).map((k) => k.turn)]) {
      if (v !== undefined && ![0, 1, 2, 3].includes(v)) fail(p.name, `turn ${v} is not 0, 1, 2 or 3`, "It counts quarter turns clockwise");
    }
    if (p.keys?.length && !p.keys.some((k) => k.frame !== undefined || k.at || k.turn !== undefined)) fail(p.name, "has keys that set nothing", "Every key should change the drawing (`frame`), the position (`at`) or the `turn`");
    let last = -1;
    for (const k of p.keys ?? []) {
      if (!(k.t >= 0 && k.t < span)) fail(p.name, `key at t=${k.t} is outside 0..${+span.toFixed(4)}s`, p.repeat ? `With repeat ${p.repeat} the keys cover ${+span.toFixed(4)}s; times start again at 0 in each repeat` : `The loop is ${loop}s`);
      if (k.t <= last) fail(p.name, `key at t=${k.t} comes after a key at t=${last}`, "Keys go in order of time, each later than the one before");
      last = k.t;
      if (k.frame !== undefined && k.frame !== "none" && !(k.frame in p.frames)) {
        fail(p.name, `key at t=${k.t} uses frame "${k.frame}", which does not exist`, `Frames: ${names.join(", ")} (or "none" to hide)`);
      }
    }
    for (const s of p.sway ?? []) loops(p.name, "sway", s.period);
    if (p.rock) loops(p.name, "rock", p.rock.period);
  }
}

const EASE: Record<Ease, (u: number) => number> = {
  linear: (u) => u,
  in: (u) => u * u,
  out: (u) => 1 - (1 - u) * (1 - u),
  inout: (u) => u * u * (3 - 2 * u),
  hold: () => 0,
};

interface Tracks {
  turns: { t: number; turn: number }[];
  frames: { t: number; frame: string | null }[];
  moves: { t: number; x: number; y: number; ease: Ease }[];
}
const solved = new WeakMap<Key[], Tracks>();

function tracks(keys: Key[]): Tracks {
  let hit = solved.get(keys);
  if (!hit) {
    hit = { turns: [], frames: [], moves: [] };
    for (const k of keys) {
      if (k.turn !== undefined) hit.turns.push({ t: k.t, turn: k.turn });
      if (k.frame !== undefined) hit.frames.push({ t: k.t, frame: k.frame === "none" ? null : k.frame });
      if (k.at) hit.moves.push({ t: k.t, x: k.at[0], y: k.at[1], ease: k.ease ?? "linear" });
    }
    solved.set(keys, hit);
  }
  return hit;
}

const turned = new WeakMap<string[], Map<number, string[]>>();
/** A drawing mirrored and turned by quarter turns clockwise. */
function orient(rows: string[], flip: boolean, turn: number): string[] {
  const code = (((turn % 4) + 4) % 4) + (flip ? 4 : 0);
  if (!code) return rows;
  let byCode = turned.get(rows);
  if (!byCode) turned.set(rows, (byCode = new Map()));
  let out = byCode.get(code);
  if (!out) {
    let g = rows.map((r) => (flip ? [...r].reverse() : [...r]));
    for (let k = 0; k < code % 4; k++) g = g[0].map((_, y) => g.map((_, x) => g[g.length - 1 - x][y]));
    out = g.map((r) => r.join(""));
    byCode.set(code, out);
  }
  return out;
}
/** Where a point of the drawing ends up after the same mirror and turns. */
function orientPoint(x: number, y: number, w: number, h: number, flip: boolean, turn: number): [number, number] {
  if (flip) x = w - 1 - x;
  for (let k = 0; k < (((turn % 4) + 4) % 4); k++) {
    [x, y] = [h - 1 - y, x];
    [w, h] = [h, w];
  }
  return [x, y];
}

/** Index of the last entry at or before tt, or -1 when tt is before them all
 *  (the caller wraps to the last entry of the previous turn). */
function at<T extends { t: number }>(list: T[], tt: number): number {
  let i = list.length - 1;
  while (i >= 0 && list[i].t > tt) i--;
  return i;
}

/** "part" or "part.anchor" → a point in art pixels. `center` aims at the
 *  middle of the anchor's pixel (for lines) instead of its corner. */
function pointOf(done: Map<string, Posed>, ref: string, center: boolean): { x: number; y: number } {
  const [name, anchor] = ref.split(".");
  const p = done.get(name)!;
  if (anchor === undefined) return { x: p.x, y: p.y };
  const spec = (p.part as Part).anchors?.[anchor];
  if (!spec) return { x: p.x, y: p.y };
  const raw = Array.isArray(spec) ? spec : (spec[p.frameName ?? ""] ?? Object.values(spec)[0]);
  const base = Object.values((p.part as Part).frames)[0];
  const [ax, ay] = orientPoint(raw[0], raw[1], base[0].length, base.length, !!(p.part as Part).flip, p.turn);
  const half = center ? Math.floor(p.scale / 2) : 0;
  return { x: p.x + ax * p.scale + half, y: p.y + ay * p.scale + half };
}

/** A line becomes a drawing just big enough to hold it, so everything that
 *  works on parts (layers, look, locate) works on lines too. */
function poseLine(part: Line, done: Map<string, Posed>): Posed {
  const { from, to, color, width = 1, sag, length } = part.line;
  const a = pointOf(done, from, true);
  const b = pointOf(done, to, true);
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  const hang = sag ?? (length !== undefined && length > d ? (Math.sqrt(length * length - d * d) / 2) * 0.8 : 0);
  // quadratic curve through a control point 2·hang below the middle
  const cx = (a.x + b.x) / 2;
  const cy = (a.y + b.y) / 2 + 2 * hang;
  const n = Math.max(2, Math.ceil((d + 2 * hang) / 2));
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const v = 1 - u;
    pts.push([Math.round(v * v * a.x + 2 * v * u * cx + u * u * b.x), Math.round(v * v * a.y + 2 * v * u * cy + u * u * b.y)]);
  }
  const x0 = Math.min(...pts.map((q) => q[0]));
  const y0 = Math.min(...pts.map((q) => q[1]));
  const w = Math.max(...pts.map((q) => q[0])) - x0 + width;
  const h = Math.max(...pts.map((q) => q[1])) - y0 + width;
  const grid = Array.from({ length: h }, () => new Array<string>(w).fill("."));
  const dab = (x: number, y: number) => {
    for (let j = 0; j < width; j++) for (let i = 0; i < width; i++) grid[y - y0 + j][x - x0 + i] = color;
  };
  for (let i = 0; i < n; i++) {
    let [x, y] = pts[i];
    const [x1, y1] = pts[i + 1];
    const dx = Math.abs(x1 - x);
    const dy = -Math.abs(y1 - y);
    const sx = x < x1 ? 1 : -1;
    const sy = y < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      dab(x, y);
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x += sx; }
      if (e2 <= dx) { err += dx; y += sy; }
    }
  }
  const frame = grid.map((row) => row.join(""));
  const hidden = done.get(from.split(".")[0])!.frame === null || done.get(to.split(".")[0])!.frame === null;
  const asPart: Part = { name: part.name, at: [x0, y0], frames: { line: frame }, z: part.z };
  return { part: asPart, frame: hidden ? null : frame, frameName: hidden ? null : "line", turn: 0, w, h, scale: 1, x: x0, y: y0, shears: [] };
}

/** Where every part is, and which drawing it shows, at time t. `loop` is the
 *  scene's loop in seconds. */
export function pose(cast: Cast, t: number, loop: number): Posed[] {
  const done = new Map<string, Posed>();
  const out: Posed[] = [];
  for (const part of cast.parts) {
    if (isLine(part)) {
      const posed = poseLine(part, done);
      done.set(part.name, posed);
      out.push(posed);
      continue;
    }
    const parent = part.parent ? done.get(part.parent.split(".")[0])! : undefined;
    const scale = part.scale ?? parent?.scale ?? 1;
    const unit = parent?.scale ?? 1;
    const origin = part.parent ? pointOf(done, part.parent, false) : { x: 0, y: 0 };
    let x = part.at[0] * unit + origin.x;
    let y = part.at[1] * unit + origin.y;
    let frameName: string | null = Object.keys(part.frames)[0];
    let turn = part.turn ?? 0;
    if (part.keys?.length) {
      const { frames, moves, turns } = tracks(part.keys);
      const span = loop / (part.repeat ?? 1);
      const local = t - (part.delay ?? 0);
      const tt = (((local % span) + span) % span) + 1e-7;
      if (frames.length) frameName = frames[(at(frames, tt) + frames.length) % frames.length].frame;
      if (turns.length) turn = turns[(at(turns, tt) + turns.length) % turns.length].turn;
      if (moves.length) {
        const i = at(moves, tt);
        const a = moves[(i + moves.length) % moves.length];
        const b = moves[(i + 1) % moves.length];
        const ta = i < 0 ? a.t - span : a.t;
        const tb = i + 1 >= moves.length ? b.t + span : b.t;
        const u = moves.length > 1 ? EASE[b.ease]((tt - ta) / (tb - ta)) : 0;
        x += Math.round(a.x + (b.x - a.x) * u);
        y += Math.round(a.y + (b.y - a.y) * u);
      }
    }
    for (const s of part.sway ?? []) {
      const d = Math.round(s.amp * Math.sin(TAU * (t / s.period + (s.phase ?? 0))));
      if (s.axis === "x") x += d;
      else y += d;
    }
    const first = orient(Object.values(part.frames)[0], !!part.flip, turn);
    const w = first[0].length * scale;
    const h = first.length * scale;
    const half = w / 2;
    const shears = parent ? [...parent.shears] : [];
    for (const s of shears) y += Math.round(s.k * (x + half - s.pivot));
    let shear: Posed["shear"];
    if (part.rock) {
      const k = (part.rock.amp * Math.sin(TAU * (t / part.rock.period + (part.rock.phase ?? 0)))) / half;
      shear = { pivot: x + half, k };
      shears.push(shear);
    }
    const frame = frameName === null ? null : orient(part.frames[frameName], !!part.flip, turn);
    const posed: Posed = { part, frame, frameName, turn, w, h, scale, x, y, shear, shears };
    done.set(part.name, posed);
    out.push(posed);
  }
  return out;
}

export interface Located {
  /** Top-left corner of the part, or the anchor if one was named; art pixels. */
  x: number;
  y: number;
  /** Size of the part in art pixels. */
  w: number;
  h: number;
  /** Name of the drawing on show; null while hidden. */
  frame: string | null;
  hidden: boolean;
}

/** For a tone, or computed parts, that must know where something is (rain
 *  that stops at an umbrella, a line from a hand to a float):
 *  `const where = locate(cast, loop)`, then `where("float", t)` or, for a
 *  named anchor, `where("can.spout", t)`. One source of truth: do not copy
 *  positions by hand. */
export function locate(cast: Cast, loop: number): (name: string, t: number) => Located {
  let when = NaN;
  let posed: Posed[] = [];
  return (name, t) => {
    if (t !== when) {
      posed = pose(cast, t, loop);
      when = t;
    }
    const [partName, anchor] = name.split(".");
    const p = posed.find((q) => q.part.name === partName);
    if (!p) throw new Error(`locate: no part named "${partName}". Parts: ${cast.parts.map((q) => q.name).join(", ")}`);
    if (anchor !== undefined && !(p.part as Part).anchors?.[anchor]) {
      throw new Error(`locate: part "${partName}" has no anchor "${anchor}". Anchors: ${Object.keys((p.part as Part).anchors ?? {}).join(", ") || "none"}`);
    }
    const { x, y } = pointOf(new Map(posed.map((q) => [q.part.name, q])), name, false);
    return { x, y, w: p.w, h: p.h, frame: p.frameName, hidden: p.frame === null };
  };
}

/** Sprite colors live after the ink ramp in the frame palette. */
export function castPalette(cast: Cast, base: number): { colors: RGB[]; index: Map<string, number> } {
  const colors: RGB[] = [];
  const index = new Map<string, number>();
  for (const [key, hex] of Object.entries(cast.palette)) {
    index.set(key, base + colors.length);
    colors.push(parseHex(hex));
  }
  return { colors, index };
}

export function drawCast(frame: Frame, posed: Posed[], index: Map<string, number>, scale: number): void {
  const { width, height, pixels } = frame;
  const ordered = posed.some((p) => p.part.z) ? [...posed].sort((a, b) => (a.part.z ?? 0) - (b.part.z ?? 0)) : posed;
  for (const p of ordered) {
    if (!p.frame) continue;
    const block = scale * p.scale;
    for (let r = 0; r < p.frame.length; r++) {
      const row = p.frame[r];
      for (let c = 0; c < row.length; c++) {
        const ch = row[c];
        if (ch === ".") continue;
        const ax = p.x + c * p.scale;
        let ay = p.y + r * p.scale;
        if (p.shear) ay += Math.round(p.shear.k * (ax + p.scale / 2 - p.shear.pivot));
        const color = index.get(ch)!;
        const x0 = ax * scale;
        const y0 = ay * scale;
        for (let y = Math.max(0, y0); y < Math.min(height, y0 + block); y++) {
          for (let x = Math.max(0, x0); x < Math.min(width, x0 + block); x++) pixels[y * width + x] = color;
        }
      }
    }
  }
}
