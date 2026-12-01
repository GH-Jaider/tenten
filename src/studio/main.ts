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
import type { Cast, Key, Line, Part, Scene } from "../core/index.ts";

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
const SCENE = document.body.dataset.scene!;
const CAST_PATH = SCENE.replace(/[^/]+$/, "cast.json");
const KEYS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
const ACCENT = "#d28d6f";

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
let tool = "pencil";
let ink = ".";

const stage = $<HTMLCanvasElement>("stage");
const overlay = $<HTMLCanvasElement>("overlay");
const pix = $<HTMLCanvasElement>("pix");
const timeline = $<HTMLCanvasElement>("timeline");

// ── state helpers ──────────────────────────────────────────────────────────

const anyPart = (name = sel.part): Part | Line | null => cast.parts.find((p) => p.name === name) ?? null;
const sprite = (name = sel.part): Part | null => {
  const p = anyPart(name);
  return p && !core.isLine(p) ? p : null;
};
const loop = (): number => scene?.loop ?? 1;
const fps = (): number => scene?.fps ?? 12.5;
const frames = (): number => (scene ? core.frameCount(scene) : 1);
const now = (): number => frame / fps();
const snap = (t: number): number => Math.round(t * fps()) / fps();

function status(message: string, bad = false): void {
  const el = $("status");
  el.textContent = message;
  el.title = message;
  el.className = bad ? "err" : "";
}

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
      await fetch("/api/draft", { method: "POST", body: JSON.stringify(cast) });
      scene = (await import(/* @vite-ignore */ `/${SCENE}?v=${++version}`)).default as Scene;
    } catch (e) {
      status((e as Error).message, true);
    }
  } while (again);
  syncing = false;
  frame %= frames();
  drawStage();
  drawTimeline();
  top();
}

function top(): void {
  const dirty = JSON.stringify(cast) !== JSON.stringify(JSON.parse(savedText));
  $("dirty").textContent = dirty ? "● unsaved" : "";
  $("clock").textContent = `${now().toFixed(2).padStart(5)}s ${String(frame).padStart(3)}/${frames()}`;
  $("zoomv").textContent = `${zoom}×`;
  $("play").textContent = playing ? "pause" : "play";
}

function select(part: string, key = -1): void {
  sel.part = part;
  sel.key = key;
  const p = sprite(part);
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
  const p = core.pose(scene.cast, now(), loop()).find((q) => q.part.name === sel.part);
  if (!p) return;
  const g = overlay.getContext("2d")!;
  g.strokeStyle = ACCENT;
  g.setLineDash([4, 3]);
  g.strokeRect(p.x * zoom + 0.5, p.y * zoom + 0.5, p.w * zoom - 1, p.h * zoom - 1);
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

stage.addEventListener("mousedown", (e) => {
  if (!scene) return;
  const ax = e.offsetX / zoom;
  const ay = e.offsetY / zoom;
  const name = hit(ax, ay);
  if (!name) return;
  if (!anyPart(name)) return status(`"${name}" is made in code (scene.ts); the Studio edits cast.json`);
  if (name !== sel.part) select(name);
  const part = sprite(name);
  if (!part) return;
  const posed = core.pose(cast, now(), loop());
  const parent = part.parent ? posed.find((q) => q.part.name === part.parent!.split(".")[0]) : undefined;
  const key = sel.key >= 0 ? part.keys?.[sel.key] : undefined;
  snapshot();
  if (key && !key.at) key.at = offsetNow(part);
  const target = key ? key.at! : part.at;
  const unit = key ? 1 : (parent?.scale ?? 1);
  const start = [...target];
  let moved = false;
  status(key ? `dragging moves the key at ${key.t}s` : "dragging moves the part's base position");
  const move = (m: MouseEvent) => {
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
const numIn = (value: number | undefined, set: (v: number | undefined) => void, step = 1): HTMLInputElement => {
  const i = el("input", { type: "number", value: value === undefined ? "" : String(value), step: String(step) });
  i.onchange = () => set(i.value === "" ? undefined : Number(i.value));
  return i;
};
const textIn = (value: string | undefined, set: (v: string) => void): HTMLInputElement => {
  const i = el("input", { type: "text", value: value ?? "" });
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
  const depth = (p: Part | Line): number => {
    let d = 0;
    for (let q: Part | Line | null = p; q && !core.isLine(q) && q.parent; q = anyPart(q.parent.split(".")[0])) d++;
    return d;
  };
  for (const p of cast.parts) {
    const node = el("div", { className: `part${p.name === sel.part ? " sel" : ""}` }, "  ".repeat(depth(p)) + p.name + (core.isLine(p) ? "  ─ line" : ""));
    node.style.whiteSpace = "pre";
    node.onclick = () => select(p.name);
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
  const flip = el("input", { type: "checkbox", checked: !!p.flip });
  flip.onchange = () => apply(() => (flip.checked ? (p.flip = true) : delete p.flip));
  box.append(
    row("parent", textIn(p.parent, set(p, "parent") as (v: string) => void)),
    row("at", numIn(p.at[0], (v) => apply(() => (p.at[0] = v ?? 0))), numIn(p.at[1], (v) => apply(() => (p.at[1] = v ?? 0)))),
    row("scale", numIn(p.scale, set(p, "scale")), el("label", {}, "layer z"), numIn(p.z, set(p, "z"))),
    row("flip", flip, el("label", {}, "turn"), numIn(p.turn, set(p, "turn"))),
    row("repeat", numIn(p.repeat, set(p, "repeat")), el("label", {}, "delay"), numIn(p.delay, set(p, "delay"), 0.08)),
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
    box.append(row(`sway ${axis}`, numIn(cur?.amp, (v) => write(v, cur?.period)), el("label", {}, "every"), numIn(cur?.period, (v) => write(cur?.amp, v), 0.5)));
  }
  const rock = (amp: number | undefined, period: number | undefined) =>
    apply(() => {
      if (amp) p.rock = { ...p.rock, amp, period: period || p.rock?.period || loop() };
      else delete p.rock;
    });
  box.append(
    row("rock", numIn(p.rock?.amp, (v) => rock(v, p.rock?.period)), el("label", {}, "every"), numIn(p.rock?.period, (v) => rock(p.rock?.amp, v), 0.5)),
    row("anchors", jsonIn(p.anchors, set(p, "anchors") as (v: unknown) => void)),
  );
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
$("duppart").onclick = () => {
  const p = anyPart();
  if (!p) return;
  const copy = JSON.parse(JSON.stringify(p)) as Part | Line;
  copy.name = freeName(p.name);
  if (apply(() => cast.parts.splice(cast.parts.indexOf(p) + 1, 0, copy))) select(copy.name);
};
$("delpart").onclick = () => {
  const p = anyPart();
  if (p && apply(() => cast.parts.splice(cast.parts.indexOf(p), 1))) select(cast.parts[0]?.name ?? "");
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
  if (!p) return void box.append(el("div", { className: "dim" }, anyPart() ? "a line has no drawings" : ""));
  for (const [name, rows] of Object.entries(p.frames)) {
    const thumb = el("canvas");
    paint(thumb, rows, Math.max(1, Math.floor(44 / Math.max(rows[0].length, rows.length))), false);
    const node = el("div", { className: `frame${name === sel.frame ? " sel" : ""}`, draggable: true, title: "drag to reorder" }, thumb, name);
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
const rowsNow = (): string[] | null => sprite()?.frames[sel.frame] ?? null;

function drawPix(preview?: string[]): void {
  const rows = preview ?? rowsNow();
  pix.style.display = rows ? "block" : "none";
  if (!rows) return;
  pxSize = Math.max(3, Math.min(28, Math.floor(328 / rows[0].length), Math.floor(300 / rows.length)));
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

function setTool(name: string): void {
  tool = name;
  for (const b of document.querySelectorAll<HTMLButtonElement>("[data-tool]")) b.classList.toggle("on", b.dataset.tool === tool);
}
$("anchorbtn").onclick = () => setTool(tool === "anchor" ? "pencil" : "anchor");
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
pix.addEventListener("mousedown", (e) => {
  const rows = rowsNow();
  if (!rows) return;
  const cell = (m: MouseEvent): [number, number] => {
    const r = pix.getBoundingClientRect();
    return [Math.floor((m.clientX - r.left) / pxSize), Math.floor((m.clientY - r.top) / pxSize)];
  };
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
    return status(`anchor "${name}" placed. Alt-click on another drawing to give it its own point there`);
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
});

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
      if (tool === "eraser" || tool === "picker") setTool("pencil");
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
const tracks = (): Part[] => cast.parts.filter((p): p is Part => !core.isLine(p));
const tlWidth = (): number => $("tlwrap").clientWidth;
const xOf = (t: number): number => GUT + (t / loop()) * (tlWidth() - GUT - 14);
const tOf = (x: number): number => Math.max(0, Math.min(loop(), ((x - GUT) / (tlWidth() - GUT - 14)) * loop()));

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
  rows.forEach((p, i) => {
    const y = HEAD + i * ROW;
    if (p.name === sel.part) {
      g.fillStyle = "#262626";
      g.fillRect(0, y, w, ROW);
    }
    g.fillStyle = p.name === sel.part ? ACCENT : "#aaa";
    g.fillText(p.name.slice(0, 17), 8, y + ROW / 2);
    const span = loop() / (p.repeat ?? 1);
    (p.keys ?? []).forEach((k, ki) => {
      for (let rep = 0; rep < (p.repeat ?? 1); rep++) {
        const t = (k.t + rep * span + (p.delay ?? 0)) % loop();
        const x = xOf(t);
        const cy = y + ROW / 2;
        const picked = p.name === sel.part && ki === sel.key && rep === 0;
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
}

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
    select(p.name, ki);
    snapshot();
    let moved = false;
    const span = loop() / (p.repeat ?? 1);
    const move = (m: MouseEvent) => {
      const t = Math.min(snap(span) - 1 / fps(), localTime(p, tOf(m.clientX - left)));
      if (t === key.t || p.keys!.some((k) => k !== key && Math.abs(k.t - t) < 1e-6)) return;
      key.t = +t.toFixed(4);
      p.keys!.sort((a, b) => a.t - b.t);
      sel.key = p.keys!.indexOf(key);
      moved = true;
      void sync();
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
  box.append(row("at second", time), row("drawing", frameSel), row("turn", turn, el("span", { className: "dim" }, "quarter turns, empty = keep")), row("moves", moves));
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
  parts();
  props();
  frameList();
  drawPix();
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
  const res = await fetch("/api/save", { method: "POST", body: JSON.stringify(cast) });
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
  if (mod) return;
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
    if (p && sel.key >= 0 && apply(() => p.keys!.splice(sel.key, 1))) select(p.name);
  } else {
    const pick = { b: "pencil", e: "eraser", g: "fill", l: "line", i: "picker" }[e.key];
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
const loaded = scene as Scene | null;
if (loaded) {
  const c = $("center");
  zoom = Math.max(1, Math.floor(Math.min((c.clientWidth - 60) / loaded.width, (c.clientHeight - 60) / loaded.height)));
}
setTool("pencil");
ink = Object.keys(cast.palette)[0] ?? ".";
select(cast.parts[0]?.name ?? "");
tick();
