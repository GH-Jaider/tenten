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
import { hash2 } from "./rand.ts";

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
  /** Mirrored left to right from here on (true) or not (false): walk off
   *  one way, come back facing the other. */
  flip?: boolean;
  /** How it gets to this `at`: "linear" (default), "in" (starts slow: a
   *  fall), "out" (ends slow: a throw), "inout", or "hold" (stay where it
   *  was until this very moment, then jump here). */
  ease?: Ease;
}

/** A motion with a name, so nobody has to spell it out key by key. Moves add
 *  to whatever the keys say, in art pixels, and several can overlap.
 *  jump, go and shake happen once at second `t` (of each repeat) and last
 *  `dur`; swing and orbit never stop and come round `every` seconds. */
export type Move =
  /** Up `height` and back down in an arc. With `to` it lands that far away
   *  and stays there. `bounces` adds that many smaller hops on landing, each
   *  0.45 as high and 0.67 as long as the one before (so one bounce makes
   *  the whole thing last 1.67 × dur, two 2.12 × dur). */
  | { do: "jump"; t: number; dur: number; height: number; to?: [number, number]; bounces?: number }
  /** Travel `to` (an offset) and stay there. `step` bobs up that many pixels
   *  at each footstep (four a second), which reads as walking; legs are
   *  still drawings. `ease` defaults to "inout". */
  | { do: "go"; t: number; dur: number; to: [number, number]; ease?: Ease; step?: number }
  /** Rattle `by` pixels from side to side (or up and down), dying away. */
  | { do: "shake"; t: number; dur: number; by: number; axis?: "x" | "y" }
  /** Stay `length` pixels from a pivot and swing `angle` degrees to each
   *  side of rest: a pendulum, a lamp, the far end of a wand or a rod (which
   *  therefore never changes length). `rest` is which way it points from
   *  the pivot when still: 180 down (default, it hangs), 90 right, 0 up,
   *  270 left. `at` is the rest position, so the pivot is `length` behind
   *  it: for a wand held in a hand, parent the tip to the hand anchor with
   *  `at: [length, 0]` and `rest: 90`. */
  | { do: "swing"; every: number; length: number; angle: number; rest?: number; phase?: number }
  /** Go round in a circle (or an oval, with [rx, ry]) centered on `at`. */
  | { do: "orbit"; every: number; radius: number | [number, number]; phase?: number };

export interface Part {
  name: string;
  /** Position follows this part (and inherits its rocking). "can" hangs it
   *  from the parent's corner, "can.spout" from one of its anchors: this
   *  part's own corner goes at that point plus `at`, so give `at` minus the
   *  spot of this drawing that should sit there ([-3, 0] to hang by a
   *  handle at its pixel [3, 0]). */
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
  /** Mirror the drawings left to right. Anchors are mirrored with them. */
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
  /** Named motions on top of the keys: [{ "do": "jump", "t": 1, "dur": 0.5,
   *  "height": 10 }]. Reach for these before writing keys by hand. A move
   *  that travels (`to`) leaves the part there until the loop starts again,
   *  so make the travels of a loop add up to zero, or hide the part at the
   *  seam. */
  moves?: Move[];
  /** Play `keys` this many times per loop (default 1): 4 turns a 2-second
   *  loop of keys into something that happens every half second. */
  repeat?: number;
  /** Start the keys this many seconds late. Twenty drops share one list of
   *  keys and differ only in `delay`. */
  delay?: number;
  /** Slide back and forth along an axis by `amp` art pixels each way.
   *  `phase` is a fraction of the period (0.25 = a quarter turn ahead). */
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

/** One number, or a range each particle picks its own value from. */
export type Range = number | [number, number];

/** Little squares that fly out of a point: sparks, confetti, dust, drops,
 *  bubbles, snow. Every particle is a function of time, so the loop closes
 *  by itself. */
export interface Emit {
  name: string;
  emit: {
    /** Where they are born: "part" (its corner), "part.anchor", or a fixed
     *  [x, y] on the canvas. A moving source leaves a trail. Nothing comes
     *  out while the source part is hidden. */
    from: string | [number, number];
    /** Palette keys; each particle picks one. */
    colors: string[];
    /** How many: per loop for a steady stream, per burst with `burst`. */
    count: number;
    /** Seconds each one lives. */
    life: Range;
    /** Moments (seconds) when they all come out at once. Without it they
     *  come out one after another all loop long (or only `between`). */
    burst?: number[];
    /** A stream runs only from the first to the second of these seconds. */
    between?: [number, number];
    /** Art pixels per second (default 0: they stay where they are born). */
    speed?: Range;
    /** Direction in degrees: 0 is up, 90 right, 180 down, 270 left.
     *  [0, 360] goes everywhere (default), [-30, 30] is a fountain. */
    angle?: Range;
    /** Pull downwards in pixels per second squared; negative floats up. */
    gravity?: number;
    /** Side of the square in art pixels (default 1). */
    size?: Range;
    /** Not square: [wide, tall] in sides. [1, 3] is a streak of rain,
     *  [2, 1] a strip of confetti. */
    shape?: [number, number];
    /** Born up to this many pixels away from the source, in a box:
     *  one number each way, or [across, down] ([100, 0] is a line of rain
     *  along the top). */
    spread?: number | [number, number];
    /** Flutter from side to side by this many art pixels each way (confetti, snow). */
    wobble?: number;
    /** Get smaller until they vanish instead of popping out at full size. */
    shrink?: boolean;
    /** Flicker on and off, a full blink every this many seconds. */
    blink?: number;
    seed?: number;
  };
  z?: number;
}

export interface Cast {
  palette: Record<string, string>;
  /** Drawn in order: later parts cover earlier ones. */
  parts: (Part | Line | Emit)[];
}

export const isLine = (p: Part | Line | Emit): p is Line => "line" in p;
export const isEmit = (p: Part | Line | Emit): p is Emit => "emit" in p;
/** A part with drawings (not a line, not an emitter). */
export const isSprite = (p: Part | Line | Emit): p is Part => !("line" in p) && !("emit" in p);

export interface Posed {
  part: Part;
  /** The drawing as it is painted (already mirrored and turned); null while
   *  the part is hidden. */
  frame: string[] | null;
  frameName: string | null;
  turn: number;
  flip: boolean;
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
      if ("z" in p.line) fail(p.name, "has `z` inside `line`", 'Put it beside: { "name": …, "z": 1, "line": { … } }');
      point(p.name, "line from", p.line.from);
      point(p.name, "line to", p.line.to);
      if (!(p.line.color in cast.palette)) fail(p.name, `line color "${p.line.color}" is not in the palette`, `Palette keys: ${Object.keys(cast.palette).join(" ")}`);
      seen.add(p.name);
      anchorsOf.set(p.name, []);
      continue;
    }
    if (isEmit(p)) {
      const e = p.emit;
      const keys = Object.keys(cast.palette).join(" ");
      if ("z" in e) fail(p.name, "has `z` inside `emit`", 'Put it beside: { "name": …, "z": 1, "emit": { … } }');
      if (typeof e.from === "string") point(p.name, "emit from", e.from);
      else if (!Array.isArray(e.from)) fail(p.name, "emit has no `from`", 'Say where the particles are born: "part", "part.anchor" or [x, y]');
      if (!e.colors?.length) fail(p.name, "emit has no colors", `Give palette keys, like "colors": ["${Object.keys(cast.palette)[0] ?? "a"}"]`);
      for (const c of e.colors) if (!(c in cast.palette)) fail(p.name, `emit color "${c}" is not in the palette`, `Palette keys: ${keys}`);
      if (!(Number.isInteger(e.count) && e.count >= 1 && e.count <= 2000)) fail(p.name, `emit count ${e.count} is not a whole number from 1 to 2000`, "It is how many particles come out per loop (or per burst)");
      const [short, long] = typeof e.life === "number" ? [e.life, e.life] : (e.life ?? [0, 0]);
      if (!(short > 0 && long >= short && long <= loop)) fail(p.name, `emit life ${JSON.stringify(e.life)} must be more than 0 and at most the ${loop}s loop`, "It is how many seconds each particle lives: a number, or [shortest, longest]");
      for (const b of e.burst ?? []) if (!(b >= 0 && b < loop)) fail(p.name, `burst at ${b}s is outside 0..${loop}s`, "Bursts are moments inside the loop");
      if (e.between && !(e.between[0] >= 0 && e.between[1] > e.between[0] && e.between[1] <= loop)) fail(p.name, `between [${e.between}] is not a stretch of the ${loop}s loop`, "Use [start, end] in seconds, start before end");
      if (e.burst && e.between) fail(p.name, "emit has both `burst` and `between`", "A burst is all at once, between is a stream for a while: keep one");
      seen.add(p.name);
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
    if (p.keys?.length && !p.keys.some((k) => k.frame !== undefined || k.at || k.turn !== undefined || k.flip !== undefined)) fail(p.name, "has keys that set nothing", "Every key should change the drawing (`frame`), the position (`at`), the `turn` or the `flip`");
    let last = -1;
    for (const k of p.keys ?? []) {
      if (!(k.t >= 0 && k.t < span)) fail(p.name, `key at t=${k.t} is outside 0..${+span.toFixed(4)}s`, p.repeat ? `With repeat ${p.repeat} the keys cover ${+span.toFixed(4)}s; times start again at 0 in each repeat` : `The loop is ${loop}s`);
      if (k.t <= last) fail(p.name, `key at t=${k.t} comes after a key at t=${last}`, "Keys go in order of time, each later than the one before");
      last = k.t;
      if (k.frame !== undefined && k.frame !== "none" && !(k.frame in p.frames)) {
        fail(p.name, `key at t=${k.t} uses frame "${k.frame}", which does not exist`, `Frames: ${names.join(", ")} (or "none" to hide)`);
      }
    }
    for (const m of p.moves ?? []) {
      if (m.do === "swing" || m.do === "orbit") {
        loops(p.name, m.do, m.every);
        continue;
      }
      if (m.do !== "jump" && m.do !== "go" && m.do !== "shake") fail(p.name, `move "${(m as { do: string }).do}" does not exist`, "Moves: jump, go, shake (once, with t and dur), swing, orbit (always, with every)");
      const end = m.t + (m.do === "jump" ? jumpLength(m.dur, m.bounces ?? 0) : m.dur);
      if (!(m.t >= 0 && m.dur > 0 && end <= span + 1e-6)) fail(p.name, `${m.do} from t=${m.t} lasting ${+(end - m.t).toFixed(3)}s does not fit in 0..${+span.toFixed(4)}s`, "Start it earlier or make it shorter; moves do not wrap around the loop");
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
  flips: { t: number; flip: boolean }[];
  frames: { t: number; frame: string | null }[];
  moves: { t: number; x: number; y: number; ease: Ease }[];
}
const solved = new WeakMap<Key[], Tracks>();

function tracks(keys: Key[]): Tracks {
  let hit = solved.get(keys);
  if (!hit) {
    hit = { turns: [], flips: [], frames: [], moves: [] };
    for (const k of keys) {
      if (k.turn !== undefined) hit.turns.push({ t: k.t, turn: k.turn });
      if (k.flip !== undefined) hit.flips.push({ t: k.t, flip: k.flip });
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
  const [ax, ay] = orientPoint(raw[0], raw[1], base[0].length, base.length, p.flip, p.turn);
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
  // slack hangs, but never deeper than the ends are apart (plus a little):
  // a float reeled in close dangles, it does not swing a long loop of string
  const hang = sag ?? (length !== undefined && length > d ? Math.min((Math.sqrt(length * length - d * d) / 2) * 0.8, 0.6 * d + 3) : 0);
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
  return { part: asPart, frame: hidden ? null : frame, frameName: hidden ? null : "line", turn: 0, flip: false, w, h, scale: 1, x: x0, y: y0, shears: [] };
}

const BOUNCE = 0.45; // each bounce keeps this much height
const jumpLength = (dur: number, bounces: number): number => {
  let total = 0;
  for (let k = 0, d = dur; k <= bounces; k++, d *= Math.sqrt(BOUNCE)) total += d;
  return total;
};
const unit = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** What one move adds to the position: `tt` is the time inside the part's
 *  own span (for the ones that happen once), `t` the scene time. */
function moved(m: Move, tt: number, t: number): [number, number] {
  if (m.do === "swing") {
    const rest = ((m.rest ?? 180) * Math.PI) / 180;
    const now = rest - ((m.angle * Math.PI) / 180) * Math.sin(TAU * (t / m.every + (m.phase ?? 0)));
    return [m.length * (Math.sin(now) - Math.sin(rest)), -m.length * (Math.cos(now) - Math.cos(rest))];
  }
  if (m.do === "orbit") {
    const [rx, ry] = typeof m.radius === "number" ? [m.radius, m.radius] : m.radius;
    const a = TAU * (t / m.every + (m.phase ?? 0));
    return [rx * Math.cos(a), ry * Math.sin(a)];
  }
  if (tt < m.t) return [0, 0];
  const u = unit((tt - m.t) / m.dur);
  if (m.do === "shake") {
    if (u >= 1) return [0, 0];
    const d = (Math.floor((tt - m.t) * 16) % 2 ? -1 : 1) * Math.ceil(m.by * (1 - u));
    return m.axis === "y" ? [0, d] : [d, 0];
  }
  if (m.do === "go") {
    const e = EASE[m.ease ?? "inout"](u);
    const steps = Math.max(1, Math.round(m.dur * 4));
    const bob = m.step && u < 1 ? m.step * Math.abs(Math.sin(Math.PI * steps * u)) : 0;
    return [m.to[0] * e, m.to[1] * e - bob];
  }
  let up = 0;
  for (let k = 0, start = m.t, h = m.height, d = m.dur; k <= (m.bounces ?? 0); k++, start += d, h *= BOUNCE, d *= Math.sqrt(BOUNCE)) {
    if (tt >= start + d) continue;
    const v = (tt - start) / d;
    up = h * 4 * v * (1 - v);
    break;
  }
  return [(m.to?.[0] ?? 0) * u, (m.to?.[1] ?? 0) * u - up];
}

const pick = (r: Range | undefined, u: number, fallback: number): number => (r === undefined ? fallback : typeof r === "number" ? r : r[0] + (r[1] - r[0]) * u);

/** The particles alive at time t, as one drawing just big enough to hold
 *  them (like a line), so layers, look and locate work on them too. */
function poseEmit(part: Emit, cast: Cast, index: number, t: number, loop: number): Posed {
  const e = part.emit;
  const seed = e.seed ?? 0;
  const born = new Map<number, { x: number; y: number } | null>();
  const source = (tb: number): { x: number; y: number } | null => {
    if (typeof e.from !== "string") return { x: e.from[0], y: e.from[1] };
    let hit = born.get(tb);
    if (hit === undefined) {
      const then = new Map(poseAll(cast, tb, loop, index).map((q) => [q.part.name, q]));
      hit = then.get(e.from.split(".")[0])!.frame === null ? null : pointOf(then, e.from, true);
      born.set(tb, hit);
    }
    return hit;
  };
  const dots: [number, number, number, number, string][] = [];
  const one = (i: number, tb: number) => {
    const age = (((t - tb) % loop) + loop) % loop;
    const r = (k: number) => hash2(i, k, seed);
    const life = pick(e.life, r(10), 1);
    if (age >= life) return;
    if (e.blink && (age / e.blink + r(8)) % 1 >= 0.5) return;
    const from = source(tb);
    if (!from) return;
    const speed = pick(e.speed, r(1), 0);
    const angle = (pick(e.angle ?? [0, 360], r(2), 0) * Math.PI) / 180;
    let size = Math.max(1, Math.round(pick(e.size, r(3), 1)));
    if (e.shrink) size = Math.max(1, Math.ceil(size * (1 - age / life)));
    const [sx, sy] = typeof e.spread === "number" ? [e.spread, e.spread] : (e.spread ?? [0, 0]);
    const [wide, tall] = e.shape ?? [1, 1];
    const x = from.x + (r(5) * 2 - 1) * sx + speed * Math.sin(angle) * age + (e.wobble ?? 0) * Math.sin(TAU * (age * 1.5 + r(7)));
    const y = from.y + (r(6) * 2 - 1) * sy - speed * Math.cos(angle) * age + 0.5 * (e.gravity ?? 0) * age * age;
    if (Math.abs(x) > 4000 || Math.abs(y) > 4000) return;
    dots.push([Math.round(x - (size * wide) / 2), Math.round(y - (size * tall) / 2), size * wide, size * tall, e.colors[Math.floor(r(4) * e.colors.length)]]);
  };
  if (e.burst) e.burst.forEach((tb, b) => { for (let i = 0; i < e.count; i++) one(b * e.count + i, tb); });
  else {
    const [t0, t1] = e.between ?? [0, loop];
    for (let i = 0; i < e.count; i++) one(i, t0 + ((i + hash2(i, 9, seed)) / e.count) * (t1 - t0));
  }
  const asPart: Part = { name: part.name, at: [0, 0], frames: { emit: [] }, z: part.z };
  if (!dots.length) return { part: asPart, frame: null, frameName: null, turn: 0, flip: false, w: 0, h: 0, scale: 1, x: 0, y: 0, shears: [] };
  const x0 = Math.min(...dots.map((d) => d[0]));
  const y0 = Math.min(...dots.map((d) => d[1]));
  const w = Math.max(...dots.map((d) => d[0] + d[2])) - x0;
  const h = Math.max(...dots.map((d) => d[1] + d[3])) - y0;
  const grid = Array.from({ length: h }, () => new Array<string>(w).fill("."));
  for (const [x, y, dw, dh, color] of dots) for (let j = 0; j < dh; j++) for (let i = 0; i < dw; i++) grid[y - y0 + j][x - x0 + i] = color;
  const frame = grid.map((row) => row.join(""));
  asPart.at = [x0, y0];
  asPart.frames = { emit: frame };
  return { part: asPart, frame, frameName: "emit", turn: 0, flip: false, w, h, scale: 1, x: x0, y: y0, shears: [] };
}

/** Where every part is, and which drawing it shows, at time t. `loop` is the
 *  scene's loop in seconds. */
export function pose(cast: Cast, t: number, loop: number): Posed[] {
  return poseAll(cast, t, loop, cast.parts.length);
}

/** Poses the parts before `until`. Emitters ask where their source was when
 *  each particle was born; that inner pass skips emitters. */
function poseAll(cast: Cast, t: number, loop: number, until: number): Posed[] {
  const done = new Map<string, Posed>();
  const out: Posed[] = [];
  const inner = until < cast.parts.length;
  for (let index = 0; index < until; index++) {
    const part = cast.parts[index];
    if (isEmit(part)) {
      if (!inner) out.push(poseEmit(part, cast, index, t, loop));
      continue;
    }
    if (isLine(part)) {
      const posed = poseLine(part, done);
      done.set(part.name, posed);
      out.push(posed);
      continue;
    }
    const parent = part.parent ? done.get(part.parent.split(".")[0])! : undefined;
    const scale = part.scale ?? parent?.scale ?? 1;
    const grain = parent?.scale ?? 1;
    const origin = part.parent ? pointOf(done, part.parent, false) : { x: 0, y: 0 };
    let x = part.at[0] * grain + origin.x;
    let y = part.at[1] * grain + origin.y;
    let frameName: string | null = Object.keys(part.frames)[0];
    let turn = part.turn ?? 0;
    let flip = !!part.flip;
    const span = loop / (part.repeat ?? 1);
    const local = t - (part.delay ?? 0);
    const tt = (((local % span) + span) % span) + 1e-7;
    if (part.moves?.length) {
      let mx = 0;
      let my = 0;
      for (const m of part.moves) {
        const [dx, dy] = moved(m, tt, t);
        mx += dx;
        my += dy;
      }
      x += Math.round(mx);
      y += Math.round(my);
    }
    if (part.keys?.length) {
      const { frames, moves, turns, flips } = tracks(part.keys);
      if (flips.length) flip = flips[(at(flips, tt) + flips.length) % flips.length].flip;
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
    const first = orient(Object.values(part.frames)[0], flip, turn);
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
    const frame = frameName === null ? null : orient(part.frames[frameName], flip, turn);
    const posed: Posed = { part, frame, frameName, turn, flip, w, h, scale, x, y, shear, shears };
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
