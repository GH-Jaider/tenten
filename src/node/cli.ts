import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";
import { scene, type Cast, type Scene } from "../core/index.ts";
import { exportScene } from "./export.ts";
import { look } from "./look.ts";
import { formatCast, studio } from "./studio.ts";
import { trace } from "./trace.ts";
import { view } from "./view.ts";

process.removeAllListeners("warning"); // stripTypeScriptTypes is flagged experimental

/** Tenten's own folder, and its core as this process runs it (.ts in the
 *  repository, .js when installed). A scene anywhere on disk imports
 *  "tenten" and gets this very core: no install in the scene's folder. */
const HOME = resolve(import.meta.dirname, "../..");
const CORE = new URL(`../core/index${import.meta.filename.endsWith(".ts") ? ".ts" : ".js"}`, import.meta.url).href;
registerHooks({
  resolve: (specifier, context, next) => (specifier === "tenten" || specifier === "#tenten" ? { url: CORE, shortCircuit: true } : next(specifier, context)),
});

const USAGE = `usage:
  tenten look <scene.ts> [--ref image.png] [--at s] [--focus part|x,y,w,h] [--n 8] [--from s] [--to s] [-o out.png]
      one PNG to judge a scene: frame, reference, background motion, detail, motion strip
  tenten export <scene.ts> -o file.gif|.mp4|.png [--scale n] [--at s] [--loops n]
  tenten view <scene.ts> [--port 4173]
      play it in the browser, reloading on every save
  tenten studio <scene.ts> [--port 4174]
      retouch its cast.json by hand: pixels, parts, keys
  tenten new <folder>
      start a scene: scene.ts and a cast.json with Clawd in it
  tenten sheet <character.json> [-o out.png] [--scale n]
      every drawing of a character side by side, to check a pose set at a glance
  tenten init
      teach the coding agent in this folder to make scenes (writes .claude/skills/tenten)
  tenten trace <image.png> --grid x,y,cell[,cellHeight] --size cols,rows [--tolerance 40]
      read pixel art off a picture: prints a palette and drawing rows`;

function die(message: string): never {
  console.error(message);
  process.exit(1);
}

const [cmd, file, ...rest] = process.argv.slice(2);
const opt = (name: string): string | undefined => {
  const i = rest.indexOf(name);
  if (i < 0) return undefined;
  if (rest[i + 1] === undefined) die(`${name} needs a value\n\n${USAGE}`);
  return rest[i + 1];
};
const num = (name: string): number | undefined => {
  const v = opt(name);
  if (v === undefined) return undefined;
  if (!Number.isFinite(Number(v))) die(`${name} must be a number, got "${v}"`);
  return Number(v);
};
if (cmd === "init") {
  const dir = resolve(".claude/skills/tenten");
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    resolve(dir, "SKILL.md"),
    `---
name: tenten
description: Make or change a Tenten animation (a looping pixel-art scene with a flat character and an optional background of dots). Use when asked to create, animate, fix or export such a scene, GIF or MP4.
---

# Tenten scenes

Tenten is installed at \`${HOME}\`. Run it as \`tenten <command>\`.

1. Read \`${HOME}/docs/AGENT.md\`. It is the whole guide: the cast, moves,
   particles, keys, the background, and the commands. The types it names are
   in \`${HOME}/src/core/\`, the examples in \`${HOME}/scenes/\`, ready
   characters and props in \`${HOME}/characters/\`, the style references in
   \`${HOME}/docs/refs/\`. Read them there; do not edit them.
2. Start with \`tenten new scenes/<name>\` (run from this folder).
3. Keep drawings and timing in \`cast.json\`; put only the background and
   what must be computed in \`scene.ts\`.
4. Plan the whole scene, write it, then look:
   \`tenten look scenes/<name>/scene.ts --focus <part> --from a --to b\`.
   Open the PNG and fix what you see. Three or four looks should be enough;
   do not export changes you have not looked at.
5. Finish with \`tenten export scenes/<name>/scene.ts -o out/<name>.gif\`
   and tell the user the path. They judge the motion; you only saw stills.
   They can retouch by hand with \`tenten studio scenes/<name>/scene.ts\`.
`,
  );
  console.log(`.claude/skills/tenten/SKILL.md written: the agent in this folder now knows how to make scenes.\nTry: tenten new scenes/first`);
  process.exit(0);
}
if (!cmd || !file || !["look", "export", "view", "studio", "new", "trace", "sheet"].includes(cmd)) die(USAGE);

try {
  if (cmd === "view") {
    view(file, num("--port") ?? 4173);
  } else if (cmd === "studio") {
    studio(file, num("--port") ?? 4174);
  } else if (cmd === "new") {
    if (existsSync(file)) die(`${file} already exists. Pick another folder name`);
    const clawd = JSON.parse(readFileSync(resolve(HOME, "characters/clawd.json"), "utf8"));
    clawd.parts[0].at = [68, 62];
    clawd.parts[0].scale = 4;
    clawd.parts[0].sway = [{ axis: "y", amp: 1, period: 2 }];
    mkdirSync(file, { recursive: true });
    writeFileSync(resolve(file, "cast.json"), formatCast(clawd));
    writeFileSync(
      resolve(file, "scene.ts"),
      `import { halftone, scene, twinkle, type Cast } from "tenten";
import cast from "./cast.json" with { type: "json" };

const LOOP = 4;

/** The background: luminance 0..1 at an art pixel and a time. Delete \`tone\`
 *  below for no background at all. */
function tone(x: number, y: number, t: number): number {
  if (y < 122) return 0;
  return 0.2 + 0.3 * twinkle(x, y, t / LOOP, 1);
}

export default scene({ width: 200, height: 150, loop: LOOP, fps: 25, tone, dots: halftone(4), cast: cast as unknown as Cast });
`,
    );
    console.log(`${file}/scene.ts and ${file}/cast.json are ready.\n  look:   tenten look ${file}/scene.ts\n  studio: tenten studio ${file}/scene.ts`);
  } else if (cmd === "sheet") {
    // one copy of the character per drawing, laid out in rows on a ground line
    const src = JSON.parse(readFileSync(file, "utf8")) as Cast;
    const root = src.parts.find((p) => "frames" in p && !("parent" in p && p.parent));
    if (!root || !("frames" in root)) die(`${file} has no part with drawings`);
    const names = Object.keys(root.frames);
    const w = root.frames[names[0]][0].length;
    const h = root.frames[names[0]].length;
    const perRow = Math.min(names.length, Math.max(1, Math.floor(240 / (w + 4))));
    const rows = Math.ceil(names.length / perRow);
    const parts = names.map((name, i) => ({ name: `d${i}`, at: [4 + (i % perRow) * (w + 4), 4 + Math.floor(i / perRow) * (h + 5)] as [number, number], frames: { [name]: root.frames[name] } }));
    const ground = { name: "ground", at: [0, 0] as [number, number], z: -1, frames: { a: Array.from({ length: rows * (h + 5) + 4 }, (_, y) => ((y - 4) % (h + 5) === h ? "~" : ".").repeat(perRow * (w + 4) + 4)) } };
    const sheet = scene({ width: perRow * (w + 4) + 4, height: rows * (h + 5) + 4, loop: 1, fps: 1, bg: "#1a1919", cast: { palette: { ...src.palette, "~": "#3a3a3a" }, parts: [ground, ...parts] } });
    const out = resolve(opt("-o") ?? `out/${basename(file).replace(/\.json$/, "")}.sheet.png`);
    mkdirSync(dirname(out), { recursive: true });
    await exportScene(sheet, out, { scale: num("--scale") ?? Math.max(2, Math.floor(1400 / sheet.width)) });
    console.log(`${out}\n${w}×${h} px, ${names.length} drawings, ${perRow} per row, left to right, top to bottom:`);
    for (let r = 0; r < rows; r++) console.log(`  row ${r + 1}: ${names.slice(r * perRow, (r + 1) * perRow).join(", ")}`);
  } else if (cmd === "trace") {
    const grid = (opt("--grid") ?? die(`trace needs --grid x,y,cell\n\n${USAGE}`)).split(",").map(Number);
    const size = (opt("--size") ?? die(`trace needs --size cols,rows\n\n${USAGE}`)).split(",").map(Number);
    if (grid.length < 3 || size.length !== 2 || [...grid, ...size].some((v) => !Number.isFinite(v))) die(`--grid is x,y,cell[,cellHeight] and --size is cols,rows, all numbers`);
    const out = trace(file, { x: grid[0], y: grid[1], pitchX: grid[2], pitchY: grid[3] ?? grid[2], cols: size[0], rows: size[1], tolerance: num("--tolerance") });
    console.log(`${out.rows.join("\n")}\n\n${formatCast({ palette: out.palette, parts: [{ name: "traced", at: [0, 0], frames: { a: out.rows } }] })}`);
  } else {
    const started = performance.now();
    const scene: Scene = (await import(pathToFileURL(resolve(file)).href)).default;
    if (!scene?.cast) die(`${file} must "export default scene({ ... })"`);
    // scenes/lago/scene.ts → "lago"
    const name = basename(file).replace(/\.ts$/, "") === "scene" ? basename(dirname(resolve(file))) : basename(file).replace(/\.ts$/, "");
    if (cmd === "look") {
      const out = resolve(opt("-o") ?? `out/${name}.look.png`);
      const { png, notes } = look(scene, { ref: opt("--ref"), focus: opt("--focus"), at: num("--at"), n: num("--n"), from: num("--from"), to: num("--to") });
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, png);
      console.log(`${out}  (${Math.round(performance.now() - started)} ms)\n${notes.join("\n")}`);
    } else {
      const out = opt("-o") ?? die(`export needs -o with a file ending in .gif, .mp4 or .png\n\n${USAGE}`);
      mkdirSync(dirname(resolve(out)), { recursive: true });
      const info = await exportScene(scene, resolve(out), { scale: num("--scale"), at: num("--at"), loops: num("--loops") });
      console.log(`${resolve(out)}  ${info}  (${Math.round(performance.now() - started)} ms)`);
    }
  }
} catch (e) {
  die((e as Error).message);
}
