import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { Scene } from "../core/index.ts";
import { exportScene } from "./export.ts";
import { look } from "./look.ts";
import { formatCast, studio } from "./studio.ts";
import { trace } from "./trace.ts";
import { view } from "./view.ts";

process.removeAllListeners("warning"); // stripTypeScriptTypes is flagged experimental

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
if (!cmd || !file || !["look", "export", "view", "studio", "new", "trace"].includes(cmd)) die(USAGE);

try {
  if (cmd === "view") {
    view(file, num("--port") ?? 4173);
  } else if (cmd === "studio") {
    studio(file, num("--port") ?? 4174);
  } else if (cmd === "new") {
    if (existsSync(file)) die(`${file} already exists. Pick another folder name`);
    const clawd = JSON.parse(readFileSync(resolve(import.meta.dirname, "../../characters/clawd.json"), "utf8"));
    clawd.parts[0].at = [68, 62];
    clawd.parts[0].scale = 4;
    clawd.parts[0].sway = [{ axis: "y", amp: 1, period: 2 }];
    mkdirSync(file, { recursive: true });
    writeFileSync(resolve(file, "cast.json"), formatCast(clawd));
    writeFileSync(
      resolve(file, "scene.ts"),
      `import { halftone, scene, twinkle, type Cast } from "#tenten";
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
    console.log(`${file}/scene.ts and ${file}/cast.json are ready.\n  look:   node src/node/cli.ts look ${file}/scene.ts\n  studio: node src/node/cli.ts studio ${file}/scene.ts`);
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
