// The page plays real scenes with Tenten's own renderer (see scripts/site.js,
// which turns the core and the scenes into the JavaScript loaded here).
import { frameCount, render, toRGBA } from "tenten";

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};
let lang = localStorage.getItem("lang") || ((navigator.language || "").startsWith("es") ? "es" : "en");

// ── the workspace: pick a scene, watch it, drag its bar ──
const film = ["1-maru", "2-koten", "3-tenbo", "4-piyo", "5-moku", "6-todos"].map((n) => `luciernaga/${n}`);
const SCENES = [
  { name: "presentacion", files: ["presentacion"],
    en: "The five characters of the library introduce themselves, then everybody jumps.",
    es: "Los cinco personajes de la librería se presentan y al final saltan todos.",
    askEn: "a small character library with a mini short to present them", askEs: "una librería pequeña de personajes con un mini short de presentación" },
  { name: "la luciérnaga", files: film,
    en: "A short film: six scenes in a row, one starring screen for each character, all chasing one firefly.",
    es: "Un corto: seis escenas encadenadas, una pantalla de protagonismo para cada personaje, todos tras una luciérnaga.",
    askEn: "a longer one, with a starring screen for each of them that the rest join", askEs: "uno larguito, con una pantalla de protagonismo de cada uno al que se une el resto" },
  { name: "lago", files: ["maru-lago"],
    en: "Rowing at night under a cloud-bitten moon, a jar of fireflies at the stern.",
    es: "Remando de noche bajo una luna mordida por las nubes, con un frasco de luciérnagas en la popa.",
    askEn: "maru rows across the lake at night", askEs: "maru cruza el lago remando de noche" },
  { name: "pesca", files: ["maru-pesca"],
    en: "Casts, waits, dozes off; a tug, a yank, nothing on the hook.",
    es: "Lanza, espera, se duerme; un tirón, un jalón, nada en el anzuelo.",
    askEn: "maru fishing from a lily pad", askEs: "maru pescando desde un nenúfar" },
  { name: "chispa", files: ["maru-chispa"],
    en: "Waves a sparkler under a tree and paints an arc of light.",
    es: "Agita una bengala bajo un árbol y pinta un arco de luz.",
    askEn: "maru waves a sparkler by a pond", askEs: "maru agita una bengala junto a un estanque" },
  { name: "confeti", files: ["maru-confeti"],
    en: "Grooves, crouches, flips a full turn in the air; confetti.",
    es: "Baila, se agacha, da una vuelta entera en el aire; confeti.",
    askEn: "maru celebrates on a lily pad", askEs: "maru celebra sobre un nenúfar" },
  { name: "canasta", files: ["maru-canasta"],
    en: "Daytime on paper: three apples fall and he catches them, almost.",
    es: "De día, sobre papel: caen tres manzanas y las atrapa, casi.",
    askEn: "maru catches apples in a basket, light theme", askEs: "maru atrapa manzanas en una canasta, tema claro" },
  { name: "halfpipe", files: ["maru-halfpipe"],
    en: "A skateboard, a pendulum, dust at every landing.",
    es: "Una patineta, un péndulo, polvo en cada aterrizaje.",
    askEn: "maru on a skateboard in a half-pipe", askEs: "maru en patineta en un half-pipe" },
  { name: "libros", files: ["maru-libros"],
    en: "Reading between two piles; the glasses slip, a page turns. No background at all.",
    es: "Leyendo entre dos pilas; se le resbalan las gafas, pasa una página. Sin fondo.",
    askEn: "maru reading between two piles of books", askEs: "maru leyendo entre dos pilas de libros" },
  { name: "mosca", files: ["mosca"],
    en: "One part, many drawings, timed by keys: maru and a fly.",
    es: "Una parte, muchos dibujos, medidos con claves: maru y una mosca.",
    askEn: "maru and a fly", askEs: "maru y una mosca" },
];

const stage = $("stage");
const ctx = stage.getContext("2d");
const DPR = Math.min(2, window.devicePixelRatio || 1);
let picked = null; // the entry of SCENES on stage
let list = []; // its scenes, played one after another
let starts = []; // when each begins, in seconds
let total = 0;
let scale = 2;
let playing = true;
let origin = performance.now();
let held = 0; // where the playhead rests while paused
let shown = "";

function fit() {
  if (!list.length) return;
  const s = list[0];
  const box = $("center");
  const k = Math.min((box.clientWidth - 40) / s.width, (box.clientHeight - 56) / s.height);
  const width = Math.max(120, Math.floor(s.width * k));
  // never under 2: at 1 a dot is a single pixel and the background turns to mush
  scale = Math.max(2, Math.min(4, Math.ceil((width * DPR) / s.width)));
  stage.width = s.width * scale;
  stage.height = s.height * scale;
  stage.style.width = width + "px";
  shown = "";
}

/** Marks on the bar: seconds, and where each scene of a film begins. */
function ruler() {
  const marks = $("ruler");
  marks.replaceChildren();
  const step = total > 30 ? 5 : total > 12 ? 2 : 1;
  for (let t = 0; t < total; t += step) marks.appendChild(el("span", "", t + "s")).style.left = (t / total) * 100 + "%";
  if (list.length > 1) for (const t of starts.slice(1)) marks.appendChild(el("span", "cut")).style.left = (t / total) * 100 + "%";
}

function describe() {
  if (!picked) return;
  $("about").textContent = picked[lang];
  $("ask").textContent = "“" + (lang === "es" ? picked.askEs : picked.askEn) + "”";
}

async function pick(entry, row) {
  for (const r of $("scenes").children) r.classList.toggle("sel", r === row);
  const loaded = await Promise.all(entry.files.map((f) => import(`./scenes/${f}/scene.js`).then((m) => m.default)));
  picked = entry;
  list = loaded;
  starts = [];
  total = 0;
  for (const s of list) {
    starts.push(total);
    total += s.loop;
  }
  held = 0;
  origin = performance.now();
  const s = list[0];
  $("mode-name").textContent = entry.name;
  $("mode-size").textContent = `· ${s.width}×${s.height} · ${total}s · ${s.fps} fps`;
  describe();
  fit();
  ruler();
}

let visible = true;
new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe($("work"));
function tick(now) {
  requestAnimationFrame(tick);
  if (!list.length || !visible) return;
  const T = playing ? ((now - origin) / 1000) % total : held;
  let i = list.length - 1;
  while (i > 0 && T < starts[i]) i--;
  const s = list[i];
  const frame = Math.min(frameCount(s) - 1, Math.floor((T - starts[i]) * s.fps));
  const key = i + ":" + frame;
  if (key !== shown) {
    const f = render(s, frame / s.fps, scale);
    ctx.putImageData(new ImageData(toRGBA(f), f.width, f.height), 0, 0);
    shown = key;
    $("clock").textContent = `${T.toFixed(2)}s / ${total}s` + (list.length > 1 ? `  · ${i + 1}/${list.length}` : "");
  }
  $("fill").style.width = (T / total) * 100 + "%";
}
requestAnimationFrame(tick);

function setPlaying(on) {
  if (on === playing) return;
  const now = performance.now();
  if (on) origin = now - held * 1000;
  else held = ((now - origin) / 1000) % total;
  playing = on;
  $("play").textContent = on ? "pause" : "play";
}
$("play").onclick = () => setPlaying(!playing);
const tl = $("tl");
const seek = (e) => {
  const box = tl.getBoundingClientRect();
  held = Math.max(0, Math.min(0.9999, (e.clientX - box.left) / box.width)) * total;
};
tl.onpointerdown = (e) => {
  if (!total) return;
  setPlaying(false);
  tl.setPointerCapture(e.pointerId);
  seek(e);
  tl.onpointermove = seek;
};
tl.onpointerup = () => (tl.onpointermove = null);
addEventListener("resize", fit);
addEventListener("keydown", (e) => {
  if (e.key === " " && e.target === document.body) {
    e.preventDefault();
    setPlaying(!playing);
  }
});

for (const entry of SCENES) {
  const row = $("scenes").appendChild(el("div", "part", entry.name));
  if (entry.files.length > 1) row.appendChild(el("small", "", ` ×${entry.files.length}`));
  row.onclick = () => pick(entry, row);
}
pick(SCENES[0], $("scenes").firstChild);

// ── drawings ──
/** `square` centers the drawing in a square canvas, so the box never changes shape. */
function paint(canvas, rows, palette, square = false) {
  const side = Math.max(rows[0].length, rows.length) + 2;
  canvas.width = square ? side : rows[0].length;
  canvas.height = square ? side : rows.length;
  const dx = (canvas.width - rows[0].length) >> 1;
  const dy = (canvas.height - rows.length) >> 1;
  const c = canvas.getContext("2d");
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (!palette[row[x]]) continue;
      c.fillStyle = palette[row[x]];
      c.fillRect(x + dx, y + dy, 1, 1);
    }
  });
}
// the logo is the title drawing of scenes/presentacion
paint($("logo"), [
  "xxx.xxx.x...x.xxx.xxx.x...x",
  ".x..x...xx..x..x..x...xx..x",
  ".x..xx..x.x.x..x..xx..x.x.x",
  ".x..x...x..xx..x..x...x..xx",
  ".x..xxx.x...x..x..xxx.x...x",
], { x: "#d28d6f" });

// ── the cast: the Studio's drawings panel ──
const CAST = {
  maru: ["A calm, lazy frog who wakes up for whatever flies past his mouth.", "Una rana tranquila y perezosa que solo despierta por lo que le pase volando frente a la boca."],
  koten: ["A proud, stubborn shiba pup: tilts its head at anything new, barks at it, and wags.", "Una cachorra shiba orgullosa y terca: ladea la cabeza ante lo nuevo, le ladra y mueve la cola."],
  tenbo: ["A nosy llama, the lookout: its neck is a periscope, and it spits.", "Una llama metiche, la vigía: su cuello es un periscopio, y escupe."],
  piyo: ["A nervous chick, always a step ahead of itself, pecking at everything.", "Un pollito nervioso, siempre un paso por delante de sí mismo, que lo picotea todo."],
  moku: ["A shy cloud whose moods change its shape: puffs up, hides as fog, rains.", "Una nube tímida a la que el ánimo le cambia la forma: se infla, se hace niebla, llueve."],
};
let who = null; // { name, data, frames, index }
let touched = 0; // when a drawing was last clicked: the cycling waits a while
function showFrame(i) {
  who.index = i;
  const [, rows] = who.frames[i];
  paint($("big"), rows, who.data.palette, true);
  [...$("frames").children].forEach((f, j) => f.classList.toggle("sel", j === i));
}
async function showWho(name, row) {
  for (const r of $("who").children) r.classList.toggle("sel", r === row);
  const data = await (await fetch(`characters/${name}.json`)).json();
  who = { name, data, frames: Object.entries(data.parts[0].frames), index: 0 };
  $("frames").replaceChildren();
  who.frames.forEach(([label, rows], i) => {
    const frame = $("frames").appendChild(el("div", "frame"));
    const canvas = frame.appendChild(el("canvas"));
    paint(canvas, rows, data.palette);
    canvas.style.width = rows[0].length * 2 + "px";
    frame.appendChild(document.createTextNode(label));
    frame.onclick = () => {
      touched = Date.now();
      showFrame(i);
    };
  });
  $("who-about").textContent = CAST[name][lang === "es" ? 1 : 0];
  showFrame(0);
}
for (const name of Object.keys(CAST)) {
  const row = $("who").appendChild(el("div", "part", name));
  row.onclick = () => showWho(name, row);
}
showWho("maru", $("who").firstChild);
setInterval(() => {
  if (who && !document.hidden && Date.now() - touched > 4000) showFrame((who.index + 1) % who.frames.length);
}, 700);

// ── commands copy on click ──
for (const cmd of document.querySelectorAll(".cmd")) {
  cmd.onclick = async () => {
    await navigator.clipboard.writeText(cmd.dataset.copy);
    cmd.classList.add("done");
    setTimeout(() => cmd.classList.remove("done"), 1200);
  };
}

// ── language ──
function speak() {
  for (const e of document.querySelectorAll("[data-es]")) {
    e.dataset.en ??= e.innerHTML;
    e.innerHTML = lang === "es" ? e.dataset.es : e.dataset.en;
  }
  document.documentElement.lang = lang;
  $("lang").textContent = lang === "es" ? "en" : "es";
  describe();
  if (who) $("who-about").textContent = CAST[who.name][lang === "es" ? 1 : 0];
}
$("lang").onclick = () => {
  lang = lang === "es" ? "en" : "es";
  localStorage.setItem("lang", lang);
  speak();
};
speak();
