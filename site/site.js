// The page plays real scenes with Tenten's own renderer (see scripts/site.js,
// which turns the core and the scenes into the JavaScript loaded here).
import { frameCount, render, toRGBA } from "tenten";

const DPR = Math.min(2, window.devicePixelRatio || 1);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};
/** Text in English with its Spanish twin, switched by the language button. */
const both = (e, en, es) => {
  e.textContent = en;
  e.dataset.es = es;
  return e;
};

/**
 * Plays scenes one after another on a canvas, forever, only while the canvas
 * is on screen. `load` fetches them the first time it is seen.
 */
function stage(canvas, load, { max = 4, onScene } = {}) {
  let scenes = null;
  let ctx = null;
  let scale = 1;
  let index = 0;
  let origin = 0; // when the current scene started
  let held = 0; // how far into it we were when playback stopped
  let shown = "";
  let visible = false;
  let paused = false;
  let running = false;
  let loading = false;

  const start = (i, now) => {
    index = i;
    origin = now;
    onScene?.(index);
  };
  const tick = (now) => {
    if (!visible || paused || !scenes) {
      running = false;
      held = now - origin;
      return;
    }
    let s = scenes[index];
    let frame = Math.floor(((now - origin) * s.fps) / 1000);
    if (frame >= frameCount(s)) {
      start((index + 1) % scenes.length, now);
      s = scenes[index];
      frame = 0;
    }
    const key = index + ":" + frame;
    if (key !== shown) {
      const f = render(s, frame / s.fps, scale);
      ctx.putImageData(new ImageData(toRGBA(f), f.width, f.height), 0, 0);
      shown = key;
    }
    requestAnimationFrame(tick);
  };
  const wake = () => {
    if (running || !visible || paused || !scenes) return;
    running = true;
    origin = performance.now() - held;
    requestAnimationFrame(tick);
  };

  new IntersectionObserver(async ([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !scenes) {
      if (loading) return;
      loading = true;
      try {
        const list = await load();
        const first = list[0];
        // never under 2: at 1 a dot is a single pixel and the background turns to mush
        scale = Math.max(2, Math.min(max, Math.ceil((canvas.clientWidth * DPR) / first.width)));
        canvas.width = first.width * scale;
        canvas.height = first.height * scale;
        ctx = canvas.getContext("2d");
        scenes = list;
        onScene?.(0);
      } catch (e) {
        console.error(e);
        return;
      }
    }
    wake();
  }, { rootMargin: "80px" }).observe(canvas);

  return {
    go(i) {
      held = 0;
      start(i, performance.now());
      shown = "";
      wake();
    },
    toggle() {
      paused = !paused;
      wake();
      return paused;
    },
  };
}
const one = (path) => async () => [(await import(path)).default];

// ── hero ──
stage(document.getElementById("hero"), one("./scenes/presentacion/scene.js"));

// ── the cast: every drawing of each character, one after another ──
const CAST = [
  ["maru", "A calm, lazy frog who wakes up for whatever flies past his mouth.", "Una rana tranquila y perezosa que solo despierta por lo que le pase volando frente a la boca."],
  ["koten", "A proud shiba pup who drops dead on its back at the slightest fright.", "Una cachorra shiba orgullosa que cae patas arriba al menor susto."],
  ["tenbo", "A nosy llama, the lookout: its neck is a periscope, and it spits.", "Una llama metiche, la vigía: su cuello es un periscopio, y escupe."],
  ["piyo", "A nervous chick, always a step ahead of itself, pecking at everything.", "Un pollito nervioso, siempre un paso por delante de sí mismo, que lo picotea todo."],
  ["moku", "A shy cloud whose moods change its shape: puffs up, hides as fog, rains.", "Una nube tímida a la que el ánimo le cambia la forma: se infla, se hace niebla, llueve."],
];
const castBox = document.getElementById("cast");
const turns = [];
for (const [name, en, es] of CAST) {
  const card = el("div", "who");
  const tile = card.appendChild(el("div", "tile"));
  const canvas = tile.appendChild(el("canvas"));
  card.appendChild(el("strong", "", name));
  const pose = card.appendChild(el("small"));
  card.appendChild(both(el("p"), en, es));
  castBox.appendChild(card);
  fetch(`characters/${name}.json`)
    .then((r) => r.json())
    .then((data) => {
      const frames = Object.entries(data.parts[0].frames);
      const rows = frames[0][1];
      const k = Math.max(1, Math.floor(Math.min(108 / rows[0].length, 84 / rows.length)));
      canvas.width = rows[0].length;
      canvas.height = rows.length;
      canvas.style.width = rows[0].length * k + "px";
      const ctx = canvas.getContext("2d");
      let i = 0;
      const draw = () => {
        const [label, art] = frames[i++ % frames.length];
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        art.forEach((row, y) => {
          for (let x = 0; x < row.length; x++) {
            const color = data.palette[row[x]];
            if (!color) continue;
            ctx.fillStyle = color;
            ctx.fillRect(x, y, 1, 1);
          }
        });
        pose.textContent = label;
      };
      draw();
      turns.push(draw);
    });
}
setInterval(() => {
  if (!document.hidden) for (const draw of turns) draw();
}, 850);

// ── gallery ──
const GALLERY = [
  ["maru-lago", "Lake", "Rowing at night under a cloud-bitten moon, a jar of fireflies at the stern.", "Lago", "Remando de noche bajo una luna mordida por las nubes, con un frasco de luciérnagas en la popa."],
  ["maru-pesca", "Fishing", "Casts, waits, dozes off; a tug, a yank, nothing on the hook.", "Pesca", "Lanza, espera, se duerme; un tirón, un jalón, nada en el anzuelo."],
  ["maru-chispa", "Sparkler", "Waves a sparkler under a tree and paints an arc of light.", "Chispa", "Agita una bengala bajo un árbol y pinta un arco de luz."],
  ["maru-confeti", "Confetti", "Grooves, crouches, flips a full turn in the air; confetti.", "Confeti", "Baila, se agacha, da una vuelta entera en el aire; confeti."],
  ["maru-canasta", "Basket", "Daytime on paper: three apples fall and he catches them, almost.", "Canasta", "De día, sobre papel: caen tres manzanas y las atrapa, casi."],
  ["maru-halfpipe", "Half-pipe", "A skateboard, a pendulum, dust at every landing.", "Half-pipe", "Una patineta, un péndulo, polvo en cada aterrizaje."],
  ["maru-libros", "Books", "Reading between two piles; the glasses slip, a page turns. No background.", "Libros", "Leyendo entre dos pilas; se le resbalan las gafas, pasa una página. Sin fondo."],
  ["mosca", "Fly", "One part, many drawings, timed by keys: maru and a fly.", "Mosca", "Una parte, muchos dibujos, medidos con claves: maru y una mosca."],
];
const gallery = document.getElementById("gallery");
for (const [folder, en, enText, es, esText] of GALLERY) {
  const card = el("div", "card");
  const canvas = card.appendChild(el("div", "frame")).appendChild(el("canvas"));
  const txt = card.appendChild(el("div", "txt"));
  txt.appendChild(both(el("strong"), en, es));
  txt.appendChild(both(el("p"), enText, esText));
  const meta = txt.appendChild(el("small", "", "…"));
  gallery.appendChild(card);
  stage(canvas, async () => {
    const s = (await import(`./scenes/${folder}/scene.js`)).default;
    meta.textContent = `${s.width}×${s.height} · ${s.loop}s loop · ${s.fps} fps`;
    // the canvas sits in a 16:10 frame: fill it without leaving it
    const box = canvas.parentElement;
    const fit = Math.min(box.clientWidth / s.width, box.clientHeight / s.height);
    canvas.style.width = Math.floor(s.width * fit) + "px";
    box.style.background = s.bg ?? "#232223";
    return [s];
  }, { max: 3 });
}

// ── the short film: six scenes in a row ──
const CHAPTERS = ["1-maru", "2-koten", "3-tenbo", "4-piyo", "5-moku", "6-todos"];
const chapters = document.getElementById("chapters");
const buttons = CHAPTERS.map((name, i) => {
  const b = chapters.appendChild(el("button", "", name.replace("-", " · ")));
  b.type = "button";
  b.onclick = () => film.go(i);
  return b;
});
const film = stage(
  document.getElementById("film"),
  () => Promise.all(CHAPTERS.map((name) => import(`./scenes/luciernaga/${name}/scene.js`).then((m) => m.default))),
  { onScene: (i) => buttons.forEach((b, j) => b.classList.toggle("on", i === j)) },
);
const filmPlay = document.getElementById("film-play");
filmPlay.onclick = () => (filmPlay.textContent = film.toggle() ? "play" : "pause");

// ── copy buttons ──
for (const b of document.querySelectorAll(".copy")) {
  b.onclick = async () => {
    await navigator.clipboard.writeText(b.dataset.copy);
    b.textContent = "copied";
    setTimeout(() => (b.textContent = "copy"), 1200);
  };
}

// ── language ──
const langButton = document.getElementById("lang");
let lang = localStorage.getItem("lang") || ((navigator.language || "").startsWith("es") ? "es" : "en");
function speak() {
  for (const e of document.querySelectorAll("[data-es]")) {
    e.dataset.en ??= e.innerHTML;
    e.innerHTML = lang === "es" ? e.dataset.es : e.dataset.en;
  }
  document.documentElement.lang = lang;
  langButton.textContent = lang === "es" ? "EN" : "ES";
}
langButton.onclick = () => {
  lang = lang === "es" ? "en" : "es";
  localStorage.setItem("lang", lang);
  speak();
};
speak();
