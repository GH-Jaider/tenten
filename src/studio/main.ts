/**
 * The Studio: retouch a scene's cast.json by hand. Three places to work:
 *   stage     the scene itself — click a part, drag it
 *   pixels    the selected drawing — pencil, eraser, fill, line, picker
 *   timeline  the keys of every part — drag to retime, double-click to add
 * Alt-drag or middle-drag the stage to pan it; ctrl/cmd + wheel zooms.
 * The stage always shows the real scene: every edit is sent to the server as
 * an unsaved draft and the scene is re-imported, so code-made parts and the
 * background react to what you draw. Nothing touches disk until Save.
 */
import * as core from "../core/index.ts";
import type { Cast, Emit, Key, Line, Move, Part, Range as Span, Scene } from "../core/index.ts";

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
const SCENE = document.body.dataset.scene!;
const CAST_PATH = document.body.dataset.cast ?? SCENE.replace(/[^/]+$/, "cast.json");
const KEYS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
const ACCENT = "#d28d6f";
/** One draft per tab: two open Studios never overwrite each other. */
const CLIENT = Math.random().toString(36).slice(2, 10);
/** Parts hidden while working (the eye in the list). Never saved. */
const hiddenParts = new Set<string>();

let cast: Cast = { palette: {}, parts: [] };
let scene: Scene | null = null;
let savedText = "{}";
let version = 0;
const undoStack: string[] = [];
const redoStack: string[] = [];
const sel = { part: "", frame: "", key: -1 };
let frame = 0;
let playing = false;
let origin = 0;
let zoom = 4;
let tool = "move";
let ink = ".";

const stage = $<HTMLCanvasElement>("stage");
const overlay = $<HTMLCanvasElement>("overlay");
const pix = $<HTMLCanvasElement>("pix");
const timeline = $<HTMLCanvasElement>("timeline");

// ── state helpers ──────────────────────────────────────────────────────────

const anyPart = (name = sel.part): Part | Line | Emit | null => cast.parts.find((p) => p.name === name) ?? null;
const sprite = (name = sel.part): Part | null => {
  const p = anyPart(name);
  return p && core.isSprite(p) ? p : null;
};
const loop = (): number => scene?.loop ?? 1;
const fps = (): number => scene?.fps ?? 12.5;
const frames = (): number => (scene ? core.frameCount(scene) : 1);
const now = (): number => frame / fps();
const snap = (t: number): number => Math.round(t * fps()) / fps();

function status(message: string, bad = false): void {
  const el = $("status");
  const box = $("error");
  el.textContent = bad ? "" : message;
  el.title = bad ? "" : message;
  // errors teach how to fix things, so they get room to be read
  box.textContent = bad ? message.replace(/\. (?=[A-Z])/g, ".\n") : "";
  box.style.display = bad ? "block" : "none";
}
$("error").onclick = () => status("");

function snapshot(): void {
  undoStack.push(JSON.stringify(cast));
  if (undoStack.length > 300) undoStack.shift();
  redoStack.length = 0;
}

function valid(): string | null {
  try {
    core.checkCast(cast, loop());
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}

/** A change that may break the cast: if it does, it is undone and the
 *  reason is shown. */
function apply(change: () => void): boolean {
  snapshot();
  change();
  const problem = valid();
  if (problem) {
    cast = JSON.parse(undoStack.pop()!);
    status(problem, true);
    panels();
    return false;
  }
  status("");
  panels();
  void sync();
  return true;
}

let syncing = false;
let again = false;
/** Sends the draft and re-imports the scene so the stage shows it. */
async function sync(): Promise<void> {
  if (syncing) {
    again = true;
    return;
  }
  syncing = true;
  do {
    again = false;
    try {
      await fetch(`/api/draft?c=${CLIENT}`, { method: "POST", body: JSON.stringify(shown()) });
      scene = (await import(/* @vite-ignore */ `/${SCENE}?v=${++version}&c=${CLIENT}`)).default as Scene;
    } catch (e) {
      status((e as Error).message, true);
    }
  } while (again);
  syncing = false;
  frame %= frames();
  parts(); // which parts are made in code is only known once the scene is back
  drawStage();
  drawTimeline();
  top();
}

/** The cast as the stage should show it: hidden parts keep their motion (so
 *  whatever rides on them stays put) but show no drawing. */
function shown(): Cast {
  if (!hiddenParts.size) return cast;
  return {
    ...cast,
    parts: cast.parts.map((p) => {
      if (!hiddenParts.has(p.name) || !core.isSprite(p)) return p;
      const keys = (p.keys ?? []).map((k) => (k.frame === undefined ? k : { ...k, frame: "none" }));
      if (keys[0]?.t === 0) keys[0] = { ...keys[0], frame: "none" };
      else keys.unshift({ t: 0, frame: "none" });
      return { ...p, keys };
    }),
  };
}

function top(): void {
  const dirty = JSON.stringify(cast) !== JSON.stringify(JSON.parse(savedText));
  $("dirty").textContent = dirty ? "● unsaved" : "";
  $("clock").textContent = `${now().toFixed(2).padStart(5)}s ${String(frame).padStart(3)}/${frames()}`;
  $("zoomv").textContent = `${zoom}×`;
  $("play").textContent = playing ? "pause" : "play";
}

/** Keys picked together (shift-click): they move, copy and delete as one. */
const picked = new Set<Key>();
let clipboard: Key[] = [];
function select(part: string, key = -1, keep = false): void {
  if (part !== sel.part || !keep) picked.clear();
  sel.part = part;
  sel.key = key;
  const p = sprite(part);
  if (key >= 0 && p?.keys?.[key]) picked.add(p.keys[key]);
  // go to the key's moment, so what you see and drag is that key
  const at = key >= 0 ? p?.keys?.[key] : undefined;
  if (p && at && !playing) frame = Math.round((((at.t + (p.delay ?? 0)) % loop()) * fps())) % frames();
  if (p) {
    const k = key >= 0 ? p.keys?.[key] : undefined;
    const shown = scene ? core.pose(scene.cast, now(), loop()).find((q) => q.part.name === part)?.frameName : null;
    const want = k?.frame && k.frame !== "none" ? k.frame : (shown ?? "");
    sel.frame = want in p.frames ? want : Object.keys(p.frames)[0];
  } else sel.frame = "";
  panels();
  drawStage();
}

// ── stage ──────────────────────────────────────────────────────────────────

function drawStage(): void {
  if (!scene) return;
  const scale = Math.max(1, Math.min(zoom, Math.floor(1800 / scene.width)));
  const f = core.render(scene, now(), scale);
  stage.width = f.width;
  stage.height = f.height;
  for (const c of [stage, overlay]) {
    c.style.width = `${scene.width * zoom}px`;
    c.style.height = `${scene.height * zoom}px`;
  }
  stage.getContext("2d")!.putImageData(new ImageData(core.toRGBA(f) as unknown as Uint8ClampedArray<ArrayBuffer>, f.width, f.height), 0, 0);
  overlay.width = scene.width * zoom;
  overlay.height = scene.height * zoom;
  mode();
  const p = core.pose(scene.cast, now(), loop()).find((q) => q.part.name === sel.part);
  if (!p || playing) return;
  const g = overlay.getContext("2d")!;
  // white over black reads on any color; dotted when the part is not showing
  const box = [p.x * zoom - 1.5, p.y * zoom - 1.5, p.w * zoom + 3, p.h * zoom + 3] as const;
  g.lineWidth = 3;
  g.strokeStyle = "#000";
  g.strokeRect(...box);
  g.lineWidth = 1;
  g.strokeStyle = "#fff";
  g.setLineDash(p.frame ? [5, 4] : [1, 4]);
  g.strokeRect(...box);
  g.setLineDash([]);
  const where = core.locate(scene.cast, loop());
  for (const a of Object.keys((p.part as Part).anchors ?? {})) {
    const at = where(`${sel.part}.${a}`, now());
    const x = (at.x + p.scale / 2) * zoom;
    const y = (at.y + p.scale / 2) * zoom;
    g.strokeStyle = "#fff";
    g.beginPath();
    g.moveTo(x - 5, y);
    g.lineTo(x + 5, y);
    g.moveTo(x, y - 5);
    g.lineTo(x, y + 5);
    g.stroke();
    g.fillStyle = "#fff";
    g.fillText(a, x + 7, y - 4);
  }
}

/** Says, on the stage itself, what a drag will do right now. */
const PAINT = new Set(["pencil", "eraser", "fill", "line", "picker"]);
function mode(): void {
  const box = $("mode");
  const p = sprite();
  const any = anyPart();
  if (!any) return void (box.innerHTML = "click a part to select it");
  if (!p) return void (box.innerHTML = core.isEmit(any) ? `<b>${any.name}</b> is particles: they come out of ${typeof any.emit.from === "string" ? `<b>${any.emit.from}</b>` : "a fixed point"}; change the numbers on the left` : `<b>${any.name}</b> is a line: it follows its two ends`);
  const key = sel.key >= 0 ? p.keys?.[sel.key] : undefined;
  const posed = scene ? core.pose(scene.cast, now(), loop()).find((q) => q.part.name === p.name) : undefined;
  const state = hiddenParts.has(p.name) ? " · hidden by you (eye)" : posed && !posed.frame ? " · not showing at this moment" : "";
  if (PAINT.has(tool)) return void (box.innerHTML = `<b>${p.name}</b> · <b>${tool}</b> draws on it, here or in the pixel grid${posed && !posed.frame ? " · not showing at this moment: use the grid" : ""} · <b>v</b> goes back to moving`);
  box.innerHTML = `<b>${p.name}</b> · drag moves ${key ? `<b>the key at ${key.t}s</b>` : "its base position"}${state}`;
}

function hit(ax: number, ay: number): string | null {
  if (!scene) return null;
  const posed = core.pose(scene.cast, now(), loop());
  const order = [...posed].sort((a, b) => (a.part.z ?? 0) - (b.part.z ?? 0)).reverse();
  for (const p of order) {
    if (!p.frame) continue;
    const c = Math.floor((ax - p.x) / p.scale);
    const r = Math.floor((ay - p.y) / p.scale);
    const row = p.frame[r];
    if (!row || c < 0 || c >= row.length) continue;
    if (row[c] !== ".") return p.part.name;
  }
  return null;
}

/** The offset the keys give a part right now, in art pixels. */
function offsetNow(part: Part): [number, number] {
  const bare: Cast = { ...cast, parts: cast.parts.map((p) => (p === part ? { ...part, keys: undefined } : p)) };
  const a = core.pose(cast, now(), loop()).find((q) => q.part.name === part.name)!;
  const b = core.pose(bare, now(), loop()).find((q) => q.part.name === part.name)!;
  return [a.x - b.x, a.y - b.y];
}

/** With a drawing tool on, a press inside the selected part draws on the
 *  drawing it is showing. False when the press is somewhere else. */
function paintOnStage(e: MouseEvent, ax: number, ay: number): boolean {
  const part = sprite();
  const q = part && core.pose(cast, now(), loop()).find((o) => o.part.name === part.name);
  if (!part || !q?.frame || !q.frameName) return false;
  const inside = (x: number, y: number) => x >= q.x && y >= q.y && x < q.x + q.w && y < q.y + q.h;
  if (!inside(ax, ay)) return false;
  if (sel.frame !== q.frameName) {
    sel.frame = q.frameName;
    frameList();
  }
  const raw = part.frames[q.frameName];
  const box = stage.getBoundingClientRect();
  const turns = ((q.turn % 4) + 4) % 4;
  paintFrom(e, (m) => {
    // stage pixel -> pixel of the drawing as painted -> pixel of the drawing as stored
    let x = Math.floor(((m.clientX - box.left) / zoom - q.x) / q.scale);
    let y = Math.floor(((m.clientY - box.top) / zoom - q.y) / q.scale);
    let w = q.frame![0].length;
    let h = q.frame!.length;
    for (let k = 0; k < turns; k++) {
      [x, y] = [y, w - 1 - x];
      [w, h] = [h, w];
    }
    if (q.flip) x = raw[0].length - 1 - x;
    return [x, y];
  });
  return true;
}

stage.addEventListener("mousedown", (e) => {
  if (!scene) return;
  const ax = e.offsetX / zoom;
  const ay = e.offsetY / zoom;
  if (PAINT.has(tool) && paintOnStage(e, ax, ay)) return;
  const name = hit(ax, ay);
  if (!name) return;
  if (!anyPart(name)) return status(`"${name}" is made in code (scene.ts); the Studio edits cast.json`);
  if (name !== sel.part) select(name);
  const part = sprite(name);
  if (!part) return;
  const posed = core.pose(cast, now(), loop());
  if (PAINT.has(tool)) return;
  const parent = part.parent ? posed.find((q) => q.part.name === part.parent!.split(".")[0]) : undefined;
  const key = sel.key >= 0 ? part.keys?.[sel.key] : undefined;
  snapshot();
  if (key && !key.at) key.at = offsetNow(part);
  const target = key ? key.at! : part.at;
  const unit = key ? 1 : (parent?.scale ?? 1);
  const start = [...target];
  let moved = false;
  let armed = false; // a click is not a drag: wait for a real pull
  const move = (m: MouseEvent) => {
    if (!armed && Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 5) return;
    armed = true;
    const dx = Math.round((m.clientX - e.clientX) / zoom / unit);
    const dy = Math.round((m.clientY - e.clientY) / zoom / unit);
    if (target[0] === start[0] + dx && target[1] === start[1] + dy) return;
    target[0] = start[0] + dx;
    target[1] = start[1] + dy;
    moved = true;
    void sync();
    props();
    keyProps();
  };
  const up = () => {
    removeEventListener("mousemove", move);
    removeEventListener("mouseup", up);
    if (!moved) cast = JSON.parse(undoStack.pop()!);
    panels();
  };
  addEventListener("mousemove", move);
  addEventListener("mouseup", up);
});

// ── parts and their properties ─────────────────────────────────────────────

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}
const row = (label: string, ...kids: Node[]): HTMLElement => el("div", { className: "row" }, el("label", {}, label), ...kids);
const numIn = (value: number | undefined, set: (v: number | undefined) => void, step = 1, hint = ""): HTMLInputElement => {
  const i = el("input", { type: "number", value: value === undefined ? "" : String(value), step: String(step), placeholder: hint, title: hint });
  i.onchange = () => set(i.value === "" ? undefined : Number(i.value));
  return i;
};
const textIn = (value: string | undefined, set: (v: string) => void, hint = ""): HTMLInputElement => {
  const i = el("input", { type: "text", value: value ?? "", placeholder: hint, title: hint });
  i.onchange = () => set(i.value.trim());
  return i;
};
const jsonIn = (value: unknown, set: (v: unknown) => void): HTMLTextAreaElement => {
  const i = el("textarea", { value: value === undefined ? "" : JSON.stringify(value), spellcheck: false });
  i.onchange = () => {
    try {
      set(i.value.trim() === "" ? undefined : JSON.parse(i.value));
    } catch (e) {
      status(`not valid JSON: ${(e as Error).message}`, true);
    }
  };
  return i;
};

function parts(): void {
  const box = $("parts");
  box.replaceChildren();
  const depth = (p: Part | Line | Emit): number => {
    let d = 0;
    for (let q: Part | Line | Emit | null = p; q && core.isSprite(q) && q.parent; q = anyPart(q.parent.split(".")[0])) d++;
    return d;
  };
  for (const p of cast.parts) {
    const off = hiddenParts.has(p.name);
    const node = el("div", { className: `part${p.name === sel.part ? " sel" : ""}${off ? " off" : ""}` }, "  ".repeat(depth(p)) + p.name + (core.isLine(p) ? "  ─ line" : core.isEmit(p) ? "  ∴ particles" : ""));
    node.style.whiteSpace = "pre";
    node.onclick = () => select(p.name);
    if (core.isSprite(p)) {
      const eye = el("span", { className: "eye", title: off ? "show it again" : "hide it while you work (it is still saved)" }, off ? "○" : "●");
      eye.onclick = (e) => {
        e.stopPropagation();
        if (off) hiddenParts.delete(p.name);
        else hiddenParts.add(p.name);
        parts();
        void sync();
      };
      node.append(eye);
    }
    box.append(node);
  }
  for (const p of scene?.cast.parts ?? []) {
    if (!anyPart(p.name)) box.append(el("div", { className: "part code", title: "made in scene.ts" }, `${p.name}  (code)`));
  }
}

function rename(old: string, name: string): void {
  if (!name || name === old) return;
  apply(() => {
    const swap = (ref: string): string => (ref === old ? name : ref.startsWith(old + ".") ? name + ref.slice(old.length) : ref);
    for (const p of cast.parts) {
      if (p.name === old) p.name = name;
      if (core.isLine(p)) {
        p.line.from = swap(p.line.from);
        p.line.to = swap(p.line.to);
      } else if (core.isEmit(p)) {
        if (typeof p.emit.from === "string") p.emit.from = swap(p.emit.from);
      } else if (p.parent) p.parent = swap(p.parent);
    }
    sel.part = name;
  });
}

function props(): void {
  const box = $("props");
  box.replaceChildren();
  const p = anyPart();
  if (!p) return void box.append(el("div", { className: "dim" }, "click a part on the stage or in the list"));
  const set = <T extends object, K extends keyof T>(obj: T, key: K) => (v: T[K] | undefined) =>
    apply(() => {
      if (v === undefined || (v as unknown) === "") delete obj[key];
      else obj[key] = v;
    });
  box.append(row("name", textIn(p.name, (v) => rename(p.name, v))));
  if (core.isLine(p)) {
    const l = p.line;
    box.append(
      row("from", textIn(l.from, set(l, "from") as (v: string) => void)),
      row("to", textIn(l.to, set(l, "to") as (v: string) => void)),
      row("color", textIn(l.color, set(l, "color") as (v: string) => void)),
      row("width", numIn(l.width, set(l, "width"))),
      row("sag", numIn(l.sag, set(l, "sag"))),
      row("length", numIn(l.length, set(l, "length"))),
      row("layer z", numIn(p.z, set(p, "z"))),
    );
    return;
  }
  if (core.isEmit(p)) {
    const e = p.emit;
    const range = (v: Span | undefined, key: "speed" | "angle" | "size" | "spread" | "shape" | "life", hint: string) =>
      textIn(v === undefined ? "" : String(v), (text) => {
        const nums = text.split(",").map(Number).filter((n) => !Number.isNaN(n));
        (set(e, key) as (v: Span | undefined) => void)(!text.trim() || !nums.length ? undefined : nums.length > 1 ? [nums[0], nums[1]] : nums[0]);
      }, hint);
    const list = (v: number[] | undefined, key: "burst" | "between", hint: string) =>
      textIn(v?.join(", ") ?? "", (text) => {
        const nums = text.split(",").map(Number).filter((n) => !Number.isNaN(n));
        set(e, key)(text.trim() && nums.length ? (nums as [number, number]) : undefined);
      }, hint);
    const flag = (key: "shrink") => {
      const box = el("input", { type: "checkbox", checked: !!e[key] });
      box.onchange = () => apply(() => (box.checked ? (e[key] = true) : delete e[key]));
      return box;
    };
    box.append(
      row("from", textIn(String(e.from), (v) => {
        const nums = v.split(",").map(Number);
        set(e, "from")(nums.length === 2 && nums.every((n) => !Number.isNaN(n)) ? (nums as [number, number]) : v);
      }, "part.anchor or x, y")),
      row("colors", textIn(e.colors.join(" "), (v) => set(e, "colors")(v.split(/[\s,]+/).filter(Boolean)), "palette keys")),
      row("count", numIn(e.count, set(e, "count") as (v: number | undefined) => void)),
      row("life", range(e.life, "life", "sec or shortest, longest")),
      row("burst at", list(e.burst, "burst", "sec, sec… (empty: a stream)")),
      row("between", list(e.between, "between", "start, end sec (stream)")),
      row("speed", range(e.speed, "speed", "px/sec or min, max")),
      row("angle", range(e.angle, "angle", "0 up · 90 right, or from, to")),
      row("size", range(e.size, "size", "px or min, max")),
      row("gravity", numIn(e.gravity, set(e, "gravity"), 1, "px/s²"), el("label", {}, "seed"), numIn(e.seed, set(e, "seed"))),
      row("spread", range(e.spread, "spread", "px, or across, down")),
      row("shape", range(e.shape, "shape", "wide, tall (1, 3 = a streak)")),
      row("wobble", numIn(e.wobble, set(e, "wobble"), 1, "px"), el("label", {}, "blink"), numIn(e.blink, set(e, "blink"), 0.1, "sec")),
      row("shrink", flag("shrink")),
      row("layer z", numIn(p.z, set(p, "z"))),
    );
    return;
  }
  const flip = el("input", { type: "checkbox", checked: !!p.flip });
  flip.onchange = () => apply(() => (flip.checked ? (p.flip = true) : delete p.flip));
  box.append(
    row("parent", textIn(p.parent, set(p, "parent") as (v: string) => void)),
    row("at x, y", numIn(p.at[0], (v) => apply(() => (p.at[0] = v ?? 0)), 1, "px"), numIn(p.at[1], (v) => apply(() => (p.at[1] = v ?? 0)), 1, "px")),
    row("scale", numIn(p.scale, set(p, "scale"), 1, "same"), el("label", {}, "layer"), numIn(p.z, set(p, "z"), 1, "0")),
    row("mirror", flip, el("label", {}, "turn"), numIn(p.turn, set(p, "turn"), 1, "0–3")),
    row("repeat", numIn(p.repeat, set(p, "repeat"), 1, "×1"), el("label", {}, "delay"), numIn(p.delay, set(p, "delay"), 0.04, "sec")),
  );
  // sway: one row per axis, amount and seconds; empty amount = none
  for (const axis of ["x", "y"] as const) {
    const cur = p.sway?.find((w) => w.axis === axis);
    const write = (amp: number | undefined, period: number | undefined) =>
      apply(() => {
        const rest = (p.sway ?? []).filter((w) => w.axis !== axis);
        if (amp) rest.push({ ...cur, axis, amp, period: period || cur?.period || loop() });
        if (rest.length) p.sway = rest;
        else delete p.sway;
      });
    box.append(row(axis === "x" ? "sway ↔" : "sway ↕", numIn(cur?.amp, (v) => write(v, cur?.period), 1, "px"), el("label", {}, "every"), numIn(cur?.period, (v) => write(cur?.amp, v), 0.5, "sec")));
  }
  const rock = (amp: number | undefined, period: number | undefined) =>
    apply(() => {
      if (amp) p.rock = { ...p.rock, amp, period: period || p.rock?.period || loop() };
      else delete p.rock;
    });
  box.append(
    row("rock", numIn(p.rock?.amp, (v) => rock(v, p.rock?.period), 1, "px"), el("label", {}, "every"), numIn(p.rock?.period, (v) => rock(p.rock?.amp, v), 0.5, "sec")),
  );
  movesEditor(box, p);
}

/** What a new move of each kind starts as, and which fields it shows. */
const MOVES: Record<Move["do"], { make: (t: number) => Move; fields: [string, string, string][] }> = {
  jump: { make: (t) => ({ do: "jump", t, dur: 0.5, height: 10 }), fields: [["t", "at", "sec"], ["dur", "lasts", "sec"], ["height", "height", "px"], ["to", "lands", "x, y (empty: in place)"], ["bounces", "bounces", "0"]] },
  go: { make: (t) => ({ do: "go", t, dur: 1, to: [20, 0] }), fields: [["t", "at", "sec"], ["dur", "lasts", "sec"], ["to", "to", "x, y"], ["step", "step", "px bob (a walk)"], ["ease", "ease", "inout"]] },
  shake: { make: (t) => ({ do: "shake", t, dur: 0.4, by: 2 }), fields: [["t", "at", "sec"], ["dur", "lasts", "sec"], ["by", "by", "px"], ["axis", "axis", "x"]] },
  swing: { make: () => ({ do: "swing", every: loop(), length: 20, angle: 30 }), fields: [["every", "every", "sec"], ["length", "string", "px"], ["angle", "angle", "degrees"], ["phase", "phase", "0–1"]] },
  orbit: { make: () => ({ do: "orbit", every: loop(), radius: 6 }), fields: [["every", "every", "sec"], ["radius", "radius", "px or rx, ry"], ["phase", "phase", "0–1"]] },
};
function movesEditor(box: HTMLElement, p: Part): void {
  box.append(el("h3", {}, "moves"));
  (p.moves ?? []).forEach((m, i) => {
    const bag = m as unknown as Record<string, unknown>;
    const del = el("button", { title: "remove this move" }, "×");
    del.onclick = () =>
      apply(() => {
        p.moves!.splice(i, 1);
        if (!p.moves!.length) delete p.moves;
      });
    const line = el("div", { className: "row" }, el("b", {}, m.do), del);
    line.style.marginTop = "6px";
    box.append(line);
    const cells: Node[] = [];
    for (const [key, label, hint] of MOVES[m.do].fields) {
      const cur = bag[key];
      const input = textIn(cur === undefined ? "" : String(cur), (text) =>
        apply(() => {
          const nums = text.split(",").map(Number);
          if (!text) delete bag[key];
          else if (key === "ease" || key === "axis") bag[key] = text;
          else if (nums.some(Number.isNaN)) return status(`"${text}" is not a number`, true);
          else bag[key] = nums.length > 1 ? nums : nums[0];
        }), hint);
      input.style.width = key === "to" || key === "radius" ? "70px" : "46px";
      cells.push(el("label", {}, label), input);
    }
    const fields = el("div", { className: "row" }, ...cells);
    fields.style.flexWrap = "wrap";
    box.append(fields);
  });
  const add = el("select", { title: "add a named motion" });
  add.append(el("option", { value: "" }, "+ move…"));
  for (const name of Object.keys(MOVES)) add.append(el("option", { value: name }, name));
  add.onchange = () => {
    const kind = add.value as Move["do"];
    if (kind) apply(() => (p.moves = [...(p.moves ?? []), MOVES[kind].make(Math.min(localTime(p, now()), loop() / (p.repeat ?? 1) - 1))]));
  };
  box.append(el("div", { className: "row" }, add));
}

const freeName = (base: string): string => {
  let name = base;
  for (let n = 2; anyPart(name); n++) name = `${base}-${n}`;
  return name;
};
$("addpart").onclick = () => {
  const name = freeName("part");
  const blank = Array.from({ length: 8 }, () => "........");
  if (apply(() => cast.parts.push({ name, at: [Math.round((scene?.width ?? 16) / 2) - 4, Math.round((scene?.height ?? 16) / 2) - 4], frames: { a: blank } }))) select(name);
};
$("addemit").onclick = () => {
  const name = freeName("particles");
  const from: string | [number, number] = sprite() ? sel.part : [Math.round((scene?.width ?? 16) / 2), Math.round((scene?.height ?? 16) / 2)];
  const color = Object.keys(cast.palette)[0];
  if (!color) return status("add a color to the palette first", true);
  if (apply(() => cast.parts.push({ name, emit: { from, colors: [color], count: 30, life: 0.8, speed: [10, 30] } }))) select(name);
};
$("addline").onclick = () => {
  const from = sprite();
  const to = cast.parts.find((q) => core.isSprite(q) && q !== from);
  const color = Object.keys(cast.palette)[0];
  if (!from || !to || !color) return status("A line joins two parts: select the one it starts from; it will go to another part, and you can change both ends on the left.", true);
  const name = freeName("line");
  if (apply(() => cast.parts.push({ name, line: { from: from.name, to: to.name, color } }))) select(name);
};
$("duppart").onclick = () => {
  const p = anyPart();
  if (!p) return;
  const copy = JSON.parse(JSON.stringify(p)) as Part | Line;
  copy.name = freeName(p.name);
  if (apply(() => cast.parts.splice(cast.parts.indexOf(p) + 1, 0, copy))) select(copy.name);
};
$("delpart").onclick = () => {
  const p = anyPart();
  if (!p) return;
  const uses = (ref: string | undefined) => ref === p.name || !!ref?.startsWith(p.name + ".");
  const riders = cast.parts.filter((q) => (core.isLine(q) ? uses(q.line.from) || uses(q.line.to) : core.isEmit(q) ? typeof q.emit.from === "string" && uses(q.emit.from) : uses(q.parent))).map((q) => q.name);
  if (riders.length) return status(`"${p.name}" cannot be deleted while ${riders.join(", ")} ${riders.length > 1 ? "depend" : "depends"} on it. Delete ${riders.length > 1 ? "those" : "that one"} first, or change ${riders.length > 1 ? "their" : "its"} parent.`, true);
  if (apply(() => cast.parts.splice(cast.parts.indexOf(p), 1))) select(cast.parts[0]?.name ?? "");
};
const nudge = (by: number) => () => {
  const p = anyPart();
  const i = p ? cast.parts.indexOf(p) : -1;
  if (!p || i + by < 0 || i + by >= cast.parts.length) return;
  apply(() => {
    cast.parts.splice(i, 1);
    cast.parts.splice(i + by, 0, p);
  });
};
$("uppart").onclick = nudge(-1);
$("downpart").onclick = nudge(1);

// ── drawings ───────────────────────────────────────────────────────────────

function paint(canvas: HTMLCanvasElement, rows: string[], px: number, dots: boolean): void {
  canvas.width = rows[0].length * px;
  canvas.height = rows.length * px;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#1b1b1b";
  g.fillRect(0, 0, canvas.width, canvas.height);
  rows.forEach((line, y) => {
    for (let x = 0; x < line.length; x++) {
      const color = cast.palette[line[x]];
      if (color) {
        g.fillStyle = color;
        g.fillRect(x * px, y * px, px, px);
      } else if (dots && px >= 5) {
        g.fillStyle = "#3a3a3a";
        g.fillRect(x * px + (px >> 1), y * px + (px >> 1), 1, 1);
      }
    }
  });
}

function frameList(): void {
  const box = $("frames");
  box.replaceChildren();
  const p = sprite();
  $<HTMLInputElement>("framename").value = p ? sel.frame : "";
  if (!p) return void box.append(el("div", { className: "dim" }, anyPart() ? "lines and particles have no drawings" : ""));
  for (const [name, rows] of Object.entries(p.frames)) {
    const thumb = el("canvas");
    paint(thumb, rows, Math.max(1, Math.floor(44 / Math.max(rows[0].length, rows.length))), false);
    const first = name === Object.keys(p.frames)[0];
    const node = el("div", { className: `frame${name === sel.frame ? " sel" : ""}`, draggable: true, title: first ? "shown when no key says otherwise · drag to reorder" : "drag to reorder" }, thumb, name);
    if (first && Object.keys(p.frames).length > 1) node.append(el("small", {}, "default"));
    node.onclick = () => {
      sel.frame = name;
      frameList();
      drawPix();
    };
    node.ondragstart = (e) => e.dataTransfer!.setData("text/plain", name);
    node.ondragover = (e) => e.preventDefault();
    node.ondrop = (e) => {
      e.preventDefault();
      const from = e.dataTransfer!.getData("text/plain");
      if (!(from in p.frames) || from === name) return;
      apply(() => {
        const names = Object.keys(p.frames).filter((n) => n !== from);
        names.splice(names.indexOf(name), 0, from);
        p.frames = Object.fromEntries(names.map((n) => [n, p.frames[n]]));
      });
    };
    box.append(node);
  }
}

const freeFrame = (p: Part, base: string): string => {
  let name = base;
  for (let n = 2; name in p.frames || name === "none"; n++) name = `${base}${n}`;
  return name;
};
$("addframe").onclick = () => {
  const p = sprite();
  if (!p) return;
  const any = Object.values(p.frames)[0];
  const name = freeFrame(p, "new");
  if (apply(() => (p.frames[name] = any.map((r) => ".".repeat(r.length))))) {
    sel.frame = name;
    panels();
  }
};
$("dupframe").onclick = () => {
  const p = sprite();
  if (!p) return;
  const name = freeFrame(p, sel.frame);
  apply(() => {
    const out: Record<string, string[]> = {};
    for (const [n, rows] of Object.entries(p.frames)) {
      out[n] = rows;
      if (n === sel.frame) out[name] = [...rows];
    }
    p.frames = out;
    sel.frame = name;
  });
};
$("delframe").onclick = () => {
  const p = sprite();
  if (!p || Object.keys(p.frames).length < 2) return status("a part needs at least one drawing", true);
  apply(() => {
    delete p.frames[sel.frame];
    const first = Object.keys(p.frames)[0];
    for (const k of p.keys ?? []) if (k.frame === sel.frame) k.frame = first;
    sel.frame = first;
  });
};
$<HTMLInputElement>("framename").onchange = (e) => {
  const p = sprite();
  const name = (e.target as HTMLInputElement).value.trim();
  if (!p || !name || name === sel.frame) return;
  if (name in p.frames || name === "none") return status(`"${name}" is taken`, true);
  apply(() => {
    p.frames = Object.fromEntries(Object.entries(p.frames).map(([n, rows]) => [n === sel.frame ? name : n, rows]));
    for (const k of p.keys ?? []) if (k.frame === sel.frame) k.frame = name;
    sel.frame = name;
  });
};

// ── pixels ─────────────────────────────────────────────────────────────────

let pxSize = 12;
let pxZoom = 0; // steps away from the automatic fit
let hover: [number, number] | null = null;
const rowsNow = (): string[] | null => sprite()?.frames[sel.frame] ?? null;

function drawPix(preview?: string[]): void {
  const rows = preview ?? rowsNow();
  pix.style.display = rows ? "block" : "none";
  if (!rows) return;
  const fit = Math.max(3, Math.min(40, Math.floor(326 / rows[0].length), Math.floor(230 / rows.length)));
  pxSize = Math.max(2, Math.round(fit * 1.4 ** pxZoom));
  paint(pix, rows, pxSize, true);
  const part = sprite()!;
  const g = pix.getContext("2d")!;
  if ($<HTMLInputElement>("onion").checked) {
    const names = Object.keys(part.frames);
    const before = part.frames[names[(names.indexOf(sel.frame) - 1 + names.length) % names.length]];
    g.globalAlpha = 0.28;
    before.forEach((line, y) => {
      for (let x = 0; x < line.length; x++) {
        if (rows[y]?.[x] !== "." || !cast.palette[line[x]]) continue;
        g.fillStyle = cast.palette[line[x]];
        g.fillRect(x * pxSize, y * pxSize, pxSize, pxSize);
      }
    });
    g.globalAlpha = 1;
  }
  for (const [name, spec] of Object.entries(part.anchors ?? {})) {
    const a = Array.isArray(spec) ? spec : (spec[sel.frame] ?? Object.values(spec)[0]);
    const cx = (a[0] + 0.5) * pxSize;
    const cy = (a[1] + 0.5) * pxSize;
    g.strokeStyle = "#fff";
    g.beginPath();
    g.moveTo(cx - 5, cy);
    g.lineTo(cx + 5, cy);
    g.moveTo(cx, cy - 5);
    g.lineTo(cx, cy + 5);
    g.stroke();
    g.fillStyle = "#fff";
    g.fillText(name, cx + 6, cy - 4);
  }
  if (hover && !preview) {
    g.strokeStyle = "#fff";
    g.strokeRect(hover[0] * pxSize + 0.5, hover[1] * pxSize + 0.5, pxSize - 1, pxSize - 1);
  }
  $<HTMLInputElement>("pw").value = String(rows[0].length);
  $<HTMLInputElement>("ph").value = String(rows.length);
}

const put = (rows: string[], x: number, y: number, ch: string): void => {
  if (y < 0 || y >= rows.length || x < 0 || x >= rows[y].length) return;
  rows[y] = rows[y].slice(0, x) + ch + rows[y].slice(x + 1);
};
function stroke(rows: string[], x0: number, y0: number, x1: number, y1: number, ch: string): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    put(rows, x0, y0, ch);
    if (x0 === x1 && y0 === y1) return;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}
function flood(rows: string[], x: number, y: number, ch: string): void {
  const from = rows[y]?.[x];
  if (from === undefined || from === ch) return;
  const todo = [[x, y]];
  while (todo.length) {
    const [cx, cy] = todo.pop()!;
    if (rows[cy]?.[cx] !== from) continue;
    put(rows, cx, cy, ch);
    todo.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
  }
}

let toolBefore = "move";
function setTool(name: string): void {
  if (name === "anchor" && tool !== "anchor") toolBefore = tool;
  tool = name;
  for (const b of document.querySelectorAll<HTMLButtonElement>("[data-tool]")) b.classList.toggle("on", b.dataset.tool === tool);
  stage.style.cursor = PAINT.has(tool) ? "crosshair" : "default";
  mode();
}
$("anchorbtn").onclick = () => {
  if (tool === "anchor") return setTool(toolBefore);
  if (!$<HTMLInputElement>("anchorname").value.trim()) return status("Type a name for the anchor first (hand, tip, spout…), then press place and click a pixel of the drawing.", true);
  setTool("anchor");
  status("click a pixel of the drawing to place the anchor");
};
function anchorList(): void {
  const box = $("anchorlist");
  box.replaceChildren();
  const names = Object.keys(sprite()?.anchors ?? {});
  for (const name of names) {
    const chip = el("span", { className: "chip", title: "click to work on this anchor" }, name);
    chip.onclick = () => ($<HTMLInputElement>("anchorname").value = name);
    box.append(chip);
  }
  if (!names.length && sprite()) box.append(el("span", { className: "dim" }, "no anchors: named points a child, a line or the code can find"));
}
$("anchordel").onclick = () => {
  const part = sprite();
  const name = $<HTMLInputElement>("anchorname").value.trim();
  if (!part?.anchors?.[name]) return status(`no anchor "${name}" on this part`, true);
  apply(() => {
    delete part.anchors![name];
    if (!Object.keys(part.anchors!).length) delete part.anchors;
  });
};
$("onion").onchange = () => drawPix();
for (const b of $("tools").querySelectorAll("button")) b.onclick = () => setTool(b.dataset.tool!);

pix.addEventListener("contextmenu", (e) => e.preventDefault());
pix.addEventListener("mousemove", (e) => {
  const cell: [number, number] = [Math.floor(e.offsetX / pxSize), Math.floor(e.offsetY / pxSize)];
  if (hover && hover[0] === cell[0] && hover[1] === cell[1]) return;
  hover = cell;
  if (!e.buttons) drawPix();
});
pix.addEventListener("mouseleave", () => {
  hover = null;
  drawPix();
});
$("pixin").onclick = () => {
  pxZoom = Math.min(4, pxZoom + 1);
  drawPix();
};
$("pixout").onclick = () => {
  pxZoom = Math.max(-3, pxZoom - 1);
  drawPix();
};
pix.addEventListener("mousedown", (e) => {
  if (tool === "move") setTool("pencil"); // the grid is only for drawing
  paintFrom(e, (m) => {
    const r = pix.getBoundingClientRect();
    return [Math.floor((m.clientX - r.left) / pxSize), Math.floor((m.clientY - r.top) / pxSize)];
  });
});
/** Runs the current drawing tool from a mouse press; `cell` says which pixel
 *  of the selected drawing the mouse is on (the grid and the stage differ). */
function paintFrom(e: MouseEvent, cell: (m: MouseEvent) => [number, number]): void {
  const rows = rowsNow();
  if (!rows) return;
  let [x, y] = cell(e);
  if (tool === "anchor") {
    const part = sprite()!;
    const name = $<HTMLInputElement>("anchorname").value.trim();
    if (!name) return status("type a name for the anchor first", true);
    apply(() => {
      const cur = part.anchors?.[name];
      // one point per drawing once the part has several drawings and the point differs
      if (cur && !Array.isArray(cur)) cur[sel.frame] = [x, y];
      else if (cur && Object.keys(part.frames).length > 1 && (cur[0] !== x || cur[1] !== y) && e.altKey) part.anchors![name] = { ...Object.fromEntries(Object.keys(part.frames).map((f) => [f, [...cur] as [number, number]])), [sel.frame]: [x, y] };
      else part.anchors = { ...part.anchors, [name]: [x, y] };
    });
    setTool(toolBefore);
    return status(`anchor "${name}" placed. To give another drawing its own point: select it, press place, alt-click`);
  }
  if (tool === "picker" || e.button === 2) {
    ink = rows[y]?.[x] ?? ".";
    setTool("pencil");
    return palette();
  }
  const ch = tool === "eraser" ? "." : ink;
  snapshot();
  const before = [...rows];
  if (tool === "fill") flood(rows, x, y, ch);
  else if (tool === "pencil" || tool === "eraser") put(rows, x, y, ch);
  drawPix();
  void sync();
  if (tool === "fill") return void frameList();
  const [x0, y0] = [x, y];
  const move = (m: MouseEvent) => {
    const [nx, ny] = cell(m);
    if (tool === "line") {
      const ghost = [...before];
      stroke(ghost, x0, y0, nx, ny, ch);
      rows.splice(0, rows.length, ...ghost);
    } else stroke(rows, x, y, nx, ny, ch);
    [x, y] = [nx, ny];
    drawPix();
    void sync();
  };
  const up = (m: MouseEvent) => {
    removeEventListener("mousemove", move);
    removeEventListener("mouseup", up);
    if (tool === "line") move(m);
    frameList();
    top();
  };
  addEventListener("mousemove", move);
  addEventListener("mouseup", up);
}

function resize(): void {
  const p = sprite();
  const w = Math.max(1, Number($<HTMLInputElement>("pw").value) | 0);
  const h = Math.max(1, Number($<HTMLInputElement>("ph").value) | 0);
  if (!p) return;
  apply(() => {
    for (const [name, rows] of Object.entries(p.frames)) {
      p.frames[name] = Array.from({ length: h }, (_, y) => (rows[y] ?? "").slice(0, w).padEnd(w, "."));
    }
  });
}
$("pw").onchange = resize;
$("ph").onchange = resize;
for (const b of document.querySelectorAll<HTMLButtonElement>("[data-shift]")) {
  b.onclick = () => {
    const p = sprite();
    const rows = rowsNow();
    if (!p || !rows) return;
    const [dx, dy] = b.dataset.shift!.split(",").map(Number);
    const w = rows[0].length;
    apply(() => {
      p.frames[sel.frame] = rows.map((_, y) => {
        const src = rows[y - dy] ?? ".".repeat(w);
        return (dx > 0 ? ".".repeat(dx) + src : src.slice(-dx)).slice(0, w).padEnd(w, ".");
      });
    });
  };
}

function palette(): void {
  const box = $("palette");
  box.replaceChildren();
  const swatch = (key: string, color: string | null) => {
    const node = el("div", { className: `sw${key === ink ? " sel" : ""}`, title: color ? `${key} ${color} — double-click to change` : "transparent" }, color ? "" : "·");
    node.style.background = color ?? "#1b1b1b";
    node.onclick = () => {
      ink = key;
      if (tool !== "fill" && tool !== "line") setTool("pencil");
      palette();
    };
    if (color) node.ondblclick = () => recolor(key);
    box.append(node);
  };
  swatch(".", null);
  for (const [key, color] of Object.entries(cast.palette)) swatch(key, color);
  const add = el("button", { title: "new color" }, "+");
  add.onclick = () => {
    const key = [...KEYS].find((k) => !(k in cast.palette));
    if (!key) return status("the palette is full", true);
    snapshot();
    cast.palette[key] = "#ffffff";
    ink = key;
    palette();
    recolor(key, false);
  };
  box.append(add);
}
function recolor(key: string, save = true): void {
  const picker = $<HTMLInputElement>("colorpick");
  if (save) snapshot();
  picker.value = cast.palette[key];
  picker.oninput = () => {
    cast.palette[key] = picker.value;
    palette();
    drawPix();
    void sync();
  };
  picker.onchange = () => {
    frameList();
    top();
  };
  picker.click();
}

// ── timeline ───────────────────────────────────────────────────────────────

const GUT = 130;
const ROW = 18;
const HEAD = 20;
const tracks = (): Part[] => cast.parts.filter(core.isSprite);
const tlWidth = (): number => $("tlwrap").clientWidth;
const xOf = (t: number): number => GUT + (t / loop()) * (tlWidth() - GUT - 30);
const tOf = (x: number): number => Math.max(0, Math.min(loop(), ((x - GUT) / (tlWidth() - GUT - 30)) * loop()));

function drawTimeline(): void {
  const rows = tracks();
  const w = tlWidth();
  const h = HEAD + rows.length * ROW + 6;
  const dpr = devicePixelRatio || 1;
  timeline.width = w * dpr;
  timeline.height = h * dpr;
  timeline.style.width = `${w}px`;
  timeline.style.height = `${h}px`;
  const g = timeline.getContext("2d")!;
  g.scale(dpr, dpr);
  g.font = "11px ui-monospace, Menlo, monospace";
  g.textBaseline = "middle";
  g.fillStyle = "#1b1b1b";
  g.fillRect(0, 0, w, h);
  for (let s = 0; s <= loop() + 1e-6; s += loop() > 12 ? 2 : 1) {
    g.fillStyle = "#2c2c2c";
    g.fillRect(Math.round(xOf(s)), HEAD - 4, 1, h);
    g.fillStyle = "#888";
    g.fillText(`${s}s`, xOf(s) + 3, 9);
  }
  const chosen = picked;
  rows.forEach((p, i) => {
    const y = HEAD + i * ROW;
    if (p.name === sel.part) {
      g.fillStyle = "#262626";
      g.fillRect(0, y, w, ROW);
    }
    g.fillStyle = p.name === sel.part ? ACCENT : "#aaa";
    g.fillText(p.name.slice(0, 17), 8, y + ROW / 2);
    const span = loop() / (p.repeat ?? 1);
    // moves: a bar while it lasts, a dotted line when it never stops
    for (const m of p.moves ?? []) {
      g.fillStyle = "#7a5646";
      if (m.do === "swing" || m.do === "orbit") {
        for (let x = xOf(0); x < xOf(loop()); x += 6) g.fillRect(x, y + ROW - 4, 3, 1);
        continue;
      }
      for (let rep = 0; rep < (p.repeat ?? 1); rep++) {
        const t0 = m.t + rep * span + (p.delay ?? 0);
        g.fillRect(xOf(t0), y + ROW - 5, Math.max(2, xOf(t0 + m.dur) - xOf(t0)), 3);
      }
    }
    (p.keys ?? []).forEach((k, ki) => {
      for (let rep = 0; rep < (p.repeat ?? 1); rep++) {
        const t = (k.t + rep * span + (p.delay ?? 0)) % loop();
        const x = xOf(t);
        const cy = y + ROW / 2;
        const picked = p.name === sel.part && rep === 0 && (ki === sel.key || chosen.has(k));
        g.beginPath();
        g.moveTo(x, cy - 5);
        g.lineTo(x + 5, cy);
        g.lineTo(x, cy + 5);
        g.lineTo(x - 5, cy);
        g.closePath();
        g.globalAlpha = rep ? 0.3 : 1;
        g.strokeStyle = picked ? "#fff" : ACCENT;
        g.fillStyle = picked ? "#fff" : ACCENT;
        if (k.at) g.fill(); // filled = moves; hollow = only changes the drawing
        g.stroke();
        g.globalAlpha = 1;
      }
    });
  });
  g.fillStyle = "#fff";
  g.fillRect(Math.round(xOf(now())), 0, 1, h);
  // keep the selected row in view
  const i = rows.findIndex((p) => p.name === sel.part);
  const wrap = $("tlwrap");
  if (i >= 0 && sel.part !== scrolledTo) {
    scrolledTo = sel.part;
    const y = HEAD + i * ROW;
    if (y < wrap.scrollTop + HEAD || y + ROW > wrap.scrollTop + wrap.clientHeight) wrap.scrollTop = Math.max(0, y - wrap.clientHeight / 2);
  }
}
let scrolledTo = "";

function keyAt(p: Part, x: number): number {
  return (p.keys ?? []).findIndex((k) => Math.abs(xOf((k.t + (p.delay ?? 0)) % loop()) - x) <= 6);
}
const localTime = (p: Part, t: number): number => {
  const span = loop() / (p.repeat ?? 1);
  return snap((((t - (p.delay ?? 0)) % span) + span) % span) % span;
};

timeline.addEventListener("mousedown", (e) => {
  const rows = tracks();
  const i = Math.floor((e.offsetY - HEAD) / ROW);
  const p = e.offsetY >= HEAD ? rows[i] : undefined;
  const scrub = (x: number) => {
    frame = Math.min(frames() - 1, Math.round(tOf(x) * fps()));
    drawStage();
    drawTimeline();
    top();
  };
  const left = timeline.getBoundingClientRect().left;
  const ki = p ? keyAt(p, e.offsetX) : -1;
  if (p && ki >= 0) {
    const key = p.keys![ki];
    if (e.shiftKey && p.name === sel.part && picked.has(key) && picked.size > 1) {
      picked.delete(key); // shift-click on a picked key lets it go
      return select(p.name, p.keys!.indexOf([...picked][0]), true);
    }
    select(p.name, ki, e.shiftKey || picked.has(key));
    snapshot();
    let moved = false;
    const span = loop() / (p.repeat ?? 1);
    const move = (m: MouseEvent) => {
      const t = Math.min(snap(span) - 1 / fps(), localTime(p, tOf(m.clientX - left)));
      const dt = t - key.t;
      const group = [...picked];
      const last = snap(span) - 1 / fps();
      // the whole group moves, or nothing does
      if (!dt || group.some((k) => k.t + dt < -1e-6 || k.t + dt > last + 1e-6)) return;
      if (p.keys!.some((k) => !picked.has(k) && group.some((q) => Math.abs(q.t + dt - k.t) < 1e-6))) return;
      for (const k of group) k.t = +Math.max(0, k.t + dt).toFixed(4);
      p.keys!.sort((a, b) => a.t - b.t);
      sel.key = p.keys!.indexOf(key);
      moved = true;
      void sync();
      keyProps();
    };
    const up = () => {
      removeEventListener("mousemove", move);
      removeEventListener("mouseup", up);
      if (!moved) undoStack.pop(); // nothing changed: keep the same objects, the picked keys point at them
      panels();
    };
    addEventListener("mousemove", move);
    addEventListener("mouseup", up);
    return;
  }
  if (p && p.name !== sel.part) select(p.name);
  else if (sel.key >= 0) select(sel.part);
  scrub(e.offsetX);
  const move = (m: MouseEvent) => scrub(m.clientX - left);
  const up = () => {
    removeEventListener("mousemove", move);
    removeEventListener("mouseup", up);
  };
  addEventListener("mousemove", move);
  addEventListener("mouseup", up);
});

function addKey(p: Part, t: number): void {
  const at = localTime(p, t);
  const existing = (p.keys ?? []).findIndex((k) => Math.abs(k.t - at) < 1e-6);
  if (existing >= 0) return select(p.name, existing);
  const key: Key = { t: +at.toFixed(4), at: offsetNow(p) };
  if (apply(() => (p.keys = [...(p.keys ?? []), key].sort((a, b) => a.t - b.t)))) select(p.name, p.keys!.indexOf(key));
}
timeline.addEventListener("dblclick", (e) => {
  const p = tracks()[Math.floor((e.offsetY - HEAD) / ROW)];
  if (p && e.offsetY >= HEAD && keyAt(p, e.offsetX) < 0) addKey(p, tOf(e.offsetX));
});

function keyProps(): void {
  const box = $("keyprops");
  box.replaceChildren();
  const p = sprite();
  if (!p) return void box.append(el("div", { className: "dim" }, "select a part to see its keys"));
  const add = el("button", {}, "+ key at playhead");
  add.onclick = () => addKey(p, now());
  box.append(el("h3", {}, `keys of ${p.name}`), el("div", { className: "row" }, add));
  const k = sel.key >= 0 ? p.keys?.[sel.key] : undefined;
  if (!k) {
    box.append(el("div", { className: "dim" }, "◆ moves · ◇ only changes the drawing. Click a key to edit it, drag it to retime, double-click a row to add one. With a key selected, dragging the part on the stage moves that key."));
    return;
  }
  const frameSel = el("select");
  for (const name of ["", ...Object.keys(p.frames), "none"]) frameSel.append(el("option", { value: name, selected: (k.frame ?? "") === name }, name === "" ? "(keep)" : name === "none" ? "none (hidden)" : name));
  frameSel.onchange = () => apply(() => (frameSel.value ? (k.frame = frameSel.value) : delete k.frame));
  const moves = el("input", { type: "checkbox", checked: !!k.at });
  moves.onchange = () =>
    apply(() => {
      if (moves.checked) k.at = offsetNow(p);
      else {
        delete k.at;
        delete k.ease;
      }
    });
  const ease = el("select");
  for (const name of ["linear", "in", "out", "inout", "hold"]) ease.append(el("option", { value: name, selected: (k.ease ?? "linear") === name }, name));
  ease.onchange = () => apply(() => (ease.value === "linear" ? delete k.ease : (k.ease = ease.value as Key["ease"])));
  const del = el("button", {}, "delete key");
  del.onclick = () => {
    if (apply(() => p.keys!.splice(sel.key, 1))) select(p.name);
  };
  const time = numIn(k.t, (v) =>
    apply(() => {
      k.t = +snap(v ?? 0).toFixed(4);
      p.keys!.sort((a, b) => a.t - b.t);
      sel.key = p.keys!.indexOf(k);
    }), +(1 / fps()).toFixed(4));
  const turn = numIn(k.turn, (v) => apply(() => (v === undefined ? delete k.turn : (k.turn = v))));
  turn.min = "0";
  turn.max = "3";
  const flipSel = el("select");
  for (const [value, label] of [["", "(keep)"], ["yes", "mirrored"], ["no", "not mirrored"]]) flipSel.append(el("option", { value, selected: (k.flip === undefined ? "" : k.flip ? "yes" : "no") === value }, label));
  flipSel.onchange = () => apply(() => (flipSel.value ? (k.flip = flipSel.value === "yes") : delete k.flip));
  box.append(row("at second", time), row("drawing", frameSel), row("turn", turn, el("span", { className: "dim" }, "quarter turns, empty = keep")), row("mirror", flipSel), row("moves", moves));
  if (k.at) {
    box.append(
      row("offset", numIn(k.at[0], (v) => apply(() => (k.at![0] = v ?? 0))), numIn(k.at[1], (v) => apply(() => (k.at![1] = v ?? 0)))),
      row("arrives", ease),
    );
  }
  box.append(el("div", { className: "row" }, del));
}

// ── everything together ────────────────────────────────────────────────────

function panels(): void {
  if (sel.part && !anyPart()) sel.part = "";
  const p = sprite();
  if (p && !(sel.frame in p.frames)) sel.frame = Object.keys(p.frames)[0];
  if (p && sel.key >= (p.keys?.length ?? 0)) sel.key = -1;
  for (const k of picked) if (!p?.keys?.includes(k)) picked.delete(k);
  if (p && sel.key >= 0 && !picked.size) picked.add(p.keys![sel.key]);
  parts();
  props();
  frameList();
  drawPix();
  anchorList();
  palette();
  drawTimeline();
  keyProps();
  top();
}

function restore(text: string): void {
  cast = JSON.parse(text);
  status("");
  panels();
  void sync();
}
const undo = () => {
  if (!undoStack.length) return;
  redoStack.push(JSON.stringify(cast));
  restore(undoStack.pop()!);
};
const redo = () => {
  if (!redoStack.length) return;
  undoStack.push(JSON.stringify(cast));
  restore(redoStack.pop()!);
};
let saving = false;
async function save(): Promise<void> {
  const problem = valid();
  if (problem) return status(`not saved: ${problem}`, true);
  saving = true;
  const res = await fetch(`/api/save?c=${CLIENT}`, { method: "POST", body: JSON.stringify(cast) });
  savedText = (await res.json()).text;
  setTimeout(() => (saving = false), 400);
  status(`saved ${CAST_PATH}`);
  top();
}
$("undo").onclick = undo;
$("redo").onclick = redo;
$("save").onclick = () => void save();

function setPlaying(on: boolean): void {
  playing = on;
  origin = performance.now() - (frame * 1000) / fps();
  top();
  drawStage(); // the selection box steps aside while it plays
}
$("play").onclick = () => setPlaying(!playing);
function tick(): void {
  if (playing && scene) {
    const f = Math.floor(((performance.now() - origin) * fps()) / 1000) % frames();
    if (f !== frame) {
      frame = f;
      drawStage();
      drawTimeline();
      top();
    }
  }
  requestAnimationFrame(tick);
}

function setZoom(z: number): void {
  zoom = Math.max(1, Math.min(24, z));
  drawStage();
  top();
}
function fitZoom(): void {
  if (!scene) return;
  const c = $("center");
  setZoom(Math.floor(Math.min((c.clientWidth - 60) / scene.width, (c.clientHeight - 60) / scene.height)));
}
$("fit").onclick = fitZoom;
const help = (on?: boolean) => {
  const box = $("help");
  box.style.display = (on ?? box.style.display !== "grid") ? "grid" : "none";
};
$("helpbtn").onclick = () => help();
$("help").onclick = (e) => {
  if (e.target === $("help")) help(false);
};
$("zoomin").onclick = () => setZoom(zoom + 1);
$("zoomout").onclick = () => setZoom(zoom - 1);
$("center").addEventListener("wheel", (e) => {
  if (!e.ctrlKey && !e.metaKey) return;
  e.preventDefault();
  setZoom(zoom + (e.deltaY < 0 ? 1 : -1));
}, { passive: false });

addEventListener("keydown", (e) => {
  const typing = ["INPUT", "TEXTAREA", "SELECT"].includes((e.target as HTMLElement).tagName);
  const mod = e.metaKey || e.ctrlKey;
  if (mod && e.key === "s") {
    e.preventDefault();
    return void save();
  }
  if (typing) return;
  if (mod && e.key === "z") {
    e.preventDefault();
    return e.shiftKey ? redo() : undo();
  }
  if (mod && e.key === "c") {
    const p = sprite();
    const keys = (p?.keys ?? []).filter((k) => picked.has(k));
    if (!keys.length) return;
    clipboard = JSON.parse(JSON.stringify(keys));
    return status(`${keys.length} key${keys.length > 1 ? "s" : ""} copied: select a part, put the playhead where they should start, cmd+v`);
  }
  if (mod && e.key === "v") {
    const p = sprite();
    if (!p || !clipboard.length) return;
    const span = loop() / (p.repeat ?? 1);
    const base = localTime(p, now()) - clipboard[0].t;
    const fresh: Key[] = [];
    for (const k of clipboard) {
      const t = +snap(k.t + base).toFixed(4);
      if (t >= span) continue;
      const copy: Key = { ...JSON.parse(JSON.stringify(k)), t };
      if (copy.frame && copy.frame !== "none" && !(copy.frame in p.frames)) delete copy.frame; // another part's drawing
      if (copy.frame !== undefined || copy.at || copy.turn !== undefined) fresh.push(copy);
    }
    if (!fresh.length) return status("nothing to paste here: the copied keys only name drawings this part does not have", true);
    const ok = apply(() => (p.keys = [...(p.keys ?? []).filter((k) => !fresh.some((f) => Math.abs(f.t - k.t) < 1e-6)), ...fresh].sort((a, b) => a.t - b.t)));
    if (ok) {
      picked.clear();
      for (const f of fresh) picked.add(f);
      select(p.name, p.keys!.indexOf(fresh[0]), true);
      status(`${fresh.length} key${fresh.length > 1 ? "s" : ""} pasted`);
    }
    return;
  }
  if (mod) return;
  if (e.key === "?") return help();
  if (e.key === "Escape") return help(false);
  if (e.key === "0") return fitZoom();
  const step = (d: number) => {
    setPlaying(false);
    frame = (frame + d + frames()) % frames();
    drawStage();
    drawTimeline();
    top();
  };
  if (e.key === " ") {
    e.preventDefault();
    setPlaying(!playing);
  } else if (e.key === "ArrowRight") step(1);
  else if (e.key === "ArrowLeft") step(-1);
  else if (e.key === "Backspace" || e.key === "Delete") {
    const p = sprite();
    if (p && picked.size && apply(() => {
      p.keys = p.keys!.filter((k) => !picked.has(k));
      if (!p.keys.length) delete p.keys;
    })) select(p.name);
  } else {
    const pick = { v: "move", b: "pencil", e: "eraser", g: "fill", l: "line", i: "picker" }[e.key];
    if (pick) setTool(pick);
  }
});
$("center").addEventListener("mousedown", (e) => {
  if (e.button !== 1 && !e.altKey) return;
  e.preventDefault();
  e.stopPropagation();
  const c = $("center");
  const [sx, sy, x0, y0] = [c.scrollLeft, c.scrollTop, e.clientX, e.clientY];
  const move = (m: MouseEvent) => c.scrollTo(sx - (m.clientX - x0), sy - (m.clientY - y0));
  const up = () => {
    removeEventListener("mousemove", move);
    removeEventListener("mouseup", up);
  };
  addEventListener("mousemove", move);
  addEventListener("mouseup", up);
}, true);
addEventListener("resize", drawTimeline);
addEventListener("beforeunload", (e) => {
  if ($("dirty").textContent) e.preventDefault();
});

new EventSource("/events").addEventListener("change", async (e) => {
  const file = (e as MessageEvent).data as string;
  if (file !== CAST_PATH) return void sync(); // scene.ts or the core changed
  if (saving) return;
  const text = (await (await fetch("/api/cast")).json()).text as string;
  if (text === savedText) return;
  if ($("dirty").textContent) return status(`${CAST_PATH} changed on disk; saving here will overwrite it`, true);
  savedText = text;
  undoStack.length = redoStack.length = 0;
  restore(text);
  status(`${CAST_PATH} changed on disk; reloaded`);
});

savedText = (await (await fetch("/api/cast")).json()).text;
cast = JSON.parse(savedText);
await sync();
fitZoom();
setTool("move");
ink = Object.keys(cast.palette)[0] ?? ".";
select(cast.parts[0]?.name ?? "");
tick();
