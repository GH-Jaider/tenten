/** `tenten view`: the scene playing in the browser, reloading when any file
 *  changes. */
import { relative, resolve, sep } from "node:path";
import { serve } from "./server.ts";

const page = (scenePath: string): string => `<!doctype html>
<meta charset="utf-8">
<title>tenten · ${scenePath}</title>
<style>
  html, body { margin: 0; height: 100%; background: #151515; color: #d6d6d6; font: 13px ui-monospace, Menlo, monospace; }
  body { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; }
  canvas { image-rendering: pixelated; background: #232223; }
  #bar { display: flex; gap: 14px; align-items: center; width: min(92vw, 1152px); }
  #bar input { flex: 1; accent-color: #d28d6f; }
  button { font: inherit; color: inherit; background: #232223; border: 1px solid #555; padding: 3px 10px; cursor: pointer; }
  #err { white-space: pre-wrap; color: #ff9d7a; max-width: 92vw; }
  .dim { color: #888; }
</style>
<script type="importmap">{"imports":{"tenten":"/@tenten/core/index.ts","#tenten":"/@tenten/core/index.ts"}}</script>
<canvas id="c"></canvas>
<div id="bar">
  <button id="play">pause</button>
  <input id="scrub" type="range" min="0" value="0" step="1">
  <span id="clock"></span>
  <span class="dim">${scenePath} · space: play/pause · ← →: step</span>
</div>
<div id="err"></div>
<script type="module">
  const err = document.getElementById("err");
  const fail = (e) => { err.textContent = String(e && e.message || e); };
  addEventListener("error", (e) => fail(e.error || e.message));
  addEventListener("unhandledrejection", (e) => fail(e.reason));
  new EventSource("/events").addEventListener("change", () => location.reload());
  try {
    const core = await import("/@tenten/core/index.ts");
    const scene = (await import("/${scenePath}")).default;
    const canvas = document.getElementById("c");
    const scrub = document.getElementById("scrub");
    const clock = document.getElementById("clock");
    const play = document.getElementById("play");
    const frames = core.frameCount(scene);
    const scale = Math.max(1, Math.min(Math.ceil(1536 / scene.width), Math.floor(Math.min(innerWidth * 0.94 / scene.width, (innerHeight - 70) / scene.height))));
    canvas.width = scene.width * scale;
    canvas.height = scene.height * scale;
    scrub.max = frames - 1;
    const ctx = canvas.getContext("2d");
    // keep playing from the same moment across reloads
    let playing = sessionStorage.getItem("paused") !== "1";
    let frame = Number(sessionStorage.getItem("frame") || 0) % frames;
    let shown = -1;
    let origin = performance.now() - frame * 1000 / scene.fps;
    const draw = () => {
      if (playing) frame = Math.floor((performance.now() - origin) * scene.fps / 1000) % frames;
      if (frame !== shown) {
        const f = core.render(scene, frame / scene.fps, scale);
        ctx.putImageData(new ImageData(core.toRGBA(f), f.width, f.height), 0, 0);
        shown = frame;
        scrub.value = frame;
        clock.textContent = (frame / scene.fps).toFixed(2).padStart(5) + "s  " + String(frame).padStart(3) + "/" + frames;
        sessionStorage.setItem("frame", frame);
      }
      requestAnimationFrame(draw);
    };
    const setPlaying = (on) => {
      playing = on;
      origin = performance.now() - frame * 1000 / scene.fps;
      play.textContent = on ? "pause" : "play";
      sessionStorage.setItem("paused", on ? "0" : "1");
    };
    const step = (d) => { setPlaying(false); frame = (frame + d + frames) % frames; };
    play.onclick = () => setPlaying(!playing);
    scrub.oninput = () => { setPlaying(false); frame = Number(scrub.value); };
    addEventListener("keydown", (e) => {
      if (e.key === " ") { e.preventDefault(); setPlaying(!playing); }
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    });
    setPlaying(playing);
    draw();
  } catch (e) { fail(e); }
</script>`;

export function sceneRel(scenePath: string, who: string): string {
  const rel = relative(process.cwd(), resolve(scenePath)).split(sep).join("/");
  if (rel.startsWith("..")) throw new Error(`${who}: ${scenePath} is outside the project folder. Run tenten from the folder that holds your scenes`);
  return rel;
}

export function view(scenePath: string, port: number): void {
  const rel = sceneRel(scenePath, "view");
  serve({ port, html: page(rel), ready: `viewing ${rel} at http://127.0.0.1:${port}  (reloads on save, ctrl+c to stop)` });
}
