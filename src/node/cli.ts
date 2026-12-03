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
import { bad, beside, bold, coral, dim, fancy, good, pad, soft, sprite, TITLE, CORAL } from "./term.ts";
import { readdirSync, statSync } from "node:fs";

process.removeAllListeners("warning"); // stripTypeScriptTypes is flagged experimental

/** Tenten's own folder, and its core as this process runs it (.ts in the
 *  repository, .js when installed). A scene anywhere on disk imports
 *  "tenten" and gets this very core: no install in the scene's folder. */
const HOME = resolve(import.meta.dirname, "../..");
const CORE = new URL(`../core/index${import.meta.filename.endsWith(".ts") ? ".ts" : ".js"}`, import.meta.url).href;
registerHooks({
  resolve: (specifier, context, next) => (specifier === "tenten" || specifier === "#tenten" ? { url: CORE, shortCircuit: true } : next(specifier, context)),
});

// ── help ──
interface Command {
  group: string;
  args: string;
  what: string;
  more?: string;
  flags?: [string, string][];
  example: string;
}
const COMMANDS: Record<string, Command> = {
  init: { group: "start", args: "", what: "teach the agent in this folder", more: "Writes .claude/skills/tenten/SKILL.md, which Claude Code reads when you ask for a scene. Run it once in the folder where your animations live.", example: "tenten init" },
  new: {
    group: "start", args: "<folder>", what: "start a scene",
    more: "Writes <folder>/scene.ts and <folder>/cast.json, with a character in it. The character breathes and blinks from the first look.",
    flags: [["--with <name>", "the character: one of yours in characters/, or maru, koten, tenbo, piyo, moku, clawd (default maru)"]],
    example: "tenten new scenes/lake --with koten",
  },
  character: { group: "start", args: "<name>", what: "start a character", more: "Writes characters/<name>.json with the thirteen usual poses as placeholders to redraw.", example: "tenten character gato" },
  view: { group: "see", args: "<scene>", what: "play it in the browser", flags: [["--port <n>", "default 4173"]], example: "tenten view scenes/lake" },
  look: {
    group: "see", args: "<scene>", what: "one picture to judge it",
    more: "A frame, a detail and a strip of the motion. Also prints what moves and how far, and warns when a body comes apart.",
    flags: [
      ["--from <s> --to <s>", "the stretch of the loop the strip covers (default: all of it)"],
      ["--n <count>", "frames in the strip (default 8)"],
      ["--at <s>", "the moment of the big frame"],
      ["--focus <part|x,y,w,h>", "what the detail panel zooms on"],
      ["--ref <image.png>", "a reference picture, shown beside the frame"],
      ["-o <out.png>", "default out/<scene>.look.png"],
    ],
    example: "tenten look scenes/lake --focus koten --from 2 --to 4",
  },
  sheet: {
    group: "see", args: "<character.json>", what: "every drawing of a character",
    flags: [["--bg <#hex>", "sheet color (a dark character gets paper by itself)"], ["--scale <n>", "output pixels per art pixel"], ["-o <out.png>", "default out/<name>.sheet.png"]],
    example: "tenten sheet characters/gato.json",
  },
  studio: {
    group: "retouch", args: "<scene>", what: "edit by hand",
    more: "In the browser: pixels, parts, keys. On a scene it edits its cast.json; give it a character.json and it edits its drawings. Saves onto the same file.",
    flags: [["--port <n>", "default 4174"]],
    example: "tenten studio scenes/lake",
  },
  export: {
    group: "finish", args: "<scene> -o <file>", what: "save a .gif, .mp4 or .png",
    flags: [["-o <file>", "the extension picks the format (.mp4 needs ffmpeg)"], ["--scale <n>", "output pixels per art pixel (default: about 1150 px wide)"], ["--loops <n>", "how many times an .mp4 plays the loop"], ["--at <s>", "the moment a .png shows"]],
    example: "tenten export scenes/lake -o out/lake.gif",
  },
  trace: {
    group: "other", args: "<image.png>", what: "read pixel art off a picture",
    more: "Prints a palette and drawing rows to paste into a cast.",
    flags: [["--grid <x,y,cell[,cellHeight]>", "where the first cell is and how big cells are, in picture pixels"], ["--size <cols,rows>", "how many cells to read"], ["--tolerance <n>", "how alike two colors must be to count as one (default 40)"]],
    example: "tenten trace clawd.png --grid 12,8,10 --size 16,14",
  },
};
const VERSION = JSON.parse(readFileSync(resolve(HOME, "package.json"), "utf8")).version as string;

const TAGLINE = "looping pixel-art animations";

/** One drawing of a character file, for the terminal. */
function portrait(file: string, pose = "idle"): string[] {
  try {
    const cast = JSON.parse(readFileSync(file, "utf8"));
    const frames = cast.parts[0].frames;
    return sprite(frames[pose] ?? Object.values(frames)[0], cast.palette);
  } catch {
    return [];
  }
}
/** The masthead: one of the cast, a different one each time, beside the name. */
function masthead(): string[] {
  if (!fancy) return [`tenten ${VERSION}  ${TAGLINE}`, ""];
  const cast = ["maru", "koten", "tenbo", "piyo", "moku"];
  const who = cast[Math.floor(Math.random() * cast.length)];
  const name = [...sprite(TITLE, { x: CORAL }), `${dim(TAGLINE)}  ${dim(VERSION)}`];
  return ["", ...beside(portrait(resolve(HOME, "characters", `${who}.json`)), name, 4).map((line) => "  " + line), ""];
}
/** The one command that makes sense next in this folder. */
function next(): string {
  let scenes: string[] = [];
  try {
    scenes = readdirSync("scenes").filter((n) => existsSync(resolve("scenes", n, "scene.ts")));
  } catch {}
  if (!scenes.length) return existsSync(".claude/skills/tenten/SKILL.md") ? "tenten new scenes/first" : "tenten init";
  const newest = scenes.sort((a, b) => statSync(resolve("scenes", b)).mtimeMs - statSync(resolve("scenes", a)).mtimeMs)[0];
  return `tenten view scenes/${newest}`;
}
function overview(): string {
  const width = Math.max(...Object.entries(COMMANDS).map(([name, c]) => `${name} ${c.args}`.length)) + 3;
  const lines = masthead();
  let group = COMMANDS.init.group;
  for (const [name, c] of Object.entries(COMMANDS)) {
    if (c.group !== group && (c.group === "see" || c.group === "other")) lines.push("");
    group = c.group;
    lines.push(`  ${pad(`${bold(name)} ${dim(c.args)}`, width)}${soft(c.what)}`);
  }
  lines.push("", `  ${coral("next")}  ${bold(next())}`, `  ${dim("more")}  ${dim("tenten help <command>")}`, "");
  return lines.join("\n");
}
function helpFor(name: string): string {
  const c = COMMANDS[name];
  const lines = ["", `  ${dim("tenten")} ${coral(bold(name))} ${soft(c.args)}`, "", `  ${c.what[0].toUpperCase()}${c.what.slice(1)}.`];
  if (c.more) lines.push(`  ${dim(c.more)}`);
  if (c.flags) {
    const width = Math.max(...c.flags.map(([flag]) => flag.length)) + 3;
    lines.push("", `  ${coral("options")}`);
    for (const [flag, what] of c.flags) lines.push(`    ${pad(soft(flag), width)}${dim(what)}`);
  }
  lines.push("", `  ${coral("example")}`, `    ${bold(c.example)}`, "");
  return lines.join("\n");
}
/** Whether a drawing is mostly dark colors (it needs a light background). */
function isDark(rows: string[], palette: Record<string, string>): boolean {
  let [light, count] = [0, 0];
  for (const row of rows) {
    for (const c of row) {
      const hex = palette[c];
      if (!hex) continue;
      light += (parseInt(hex.slice(1, 3), 16) * 0.3 + parseInt(hex.slice(3, 5), 16) * 0.59 + parseInt(hex.slice(5, 7), 16) * 0.11) / 255;
      count++;
    }
  }
  return count > 0 && light / count < 0.3;
}
/** A finished step: what was made, then the commands that follow, aligned. */
function done(what: string, next: [string, string][], art: string[] = []): void {
  const width = Math.max(0, ...next.map(([label]) => label.length)) + 3;
  const text = [`${good("✓")} ${what}`, ...next.map(([label, command]) => `  ${pad(dim(label), width)}${bold(command)}`)];
  console.log(art.length ? ["", ...beside(art, text, 4).map((line) => "  " + line), ""].join("\n") : text.join("\n"));
}
/** The nearest command to a mistyped one, if any is close. */
function nearest(word: string): string | undefined {
  const distance = (a: string, b: string): number => {
    const row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      let prev = row[0];
      row[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const keep = row[j];
        row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
        prev = keep;
      }
    }
    return row[b.length];
  };
  const best = Object.keys(COMMANDS).map((name) => [distance(word, name), name] as const).sort((a, b) => a[0] - b[0])[0];
  return best[0] <= 2 ? best[1] : undefined;
}

function die(message: string): never {
  const [first, ...more] = message.split("\n");
  console.error(fancy ? `${bad("✗")} ${first}${more.length ? "\n" + more.join("\n") : ""}` : message);
  process.exit(1);
}

const argv = process.argv.slice(2);
if (argv.length === 0 || argv[0] === "help" || argv[0] === "--help" || argv[0] === "-h") {
  const about = argv[0] === "help" ? argv[1] : undefined;
  if (about && !COMMANDS[about]) die(`tenten has no command "${about}".\n  ${dim("every command:")} tenten`);
  console.log(about ? helpFor(about) : overview());
  process.exit(0);
}
if (argv[0] === "--version" || argv[0] === "-v") {
  console.log(VERSION);
  process.exit(0);
}
const [cmd, given, ...rest] = argv;
if (!COMMANDS[cmd]) {
  const guess = nearest(cmd);
  die(`tenten has no command "${cmd}".${guess ? ` Did you mean ${bold("tenten " + guess)}?` : ""}\n  ${dim("every command:")} tenten`);
}
const USAGE = helpFor(cmd);
if (given === "--help" || given === "-h") {
  console.log(USAGE);
  process.exit(0);
}
// a scene can be named by its folder
const file = given && ["look", "export", "view", "studio"].includes(cmd) && !/\.(ts|json)$/.test(given) && existsSync(resolve(given, "scene.ts")) ? `${given.replace(/\/$/, "")}/scene.ts` : given;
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
2. Start with \`tenten new scenes/<name> --with <character>\` (run from this folder).
3. Keep drawings and timing in \`cast.json\`; put only the background and
   what must be computed in \`scene.ts\`.
4. Plan the whole scene, write it, then look:
   \`tenten look scenes/<name>/scene.ts --focus <part> --from a --to b\`.
   Open the PNG and fix what you see. Three or four looks should be enough;
   do not export changes you have not looked at.
5. Finish with \`tenten export scenes/<name>/scene.ts -o out/<name>.gif\`
   and tell the user the path. They judge the motion; you only saw stills.
   They can retouch by hand with \`tenten studio scenes/<name>/scene.ts\`.

A character of their own: \`tenten character <name>\` starts
\`characters/<name>.json\`; the guide's "Making a character" says how to
draw it, and \`tenten new scenes/<x> --with <name>\` puts it in a scene.
`,
  );
  done(`the agent in this folder now knows how to make scenes ${dim("(.claude/skills/tenten/SKILL.md)")}`, [["start a scene", "tenten new scenes/first"], ["or just ask it", "\"maru fishing from a lily pad at night\""]]);
  process.exit(0);
}
if (!file || file.startsWith("-")) die(`tenten ${cmd} needs ${COMMANDS[cmd].args.split(" ")[0]}.\n\n${USAGE}`);

try {
  if (cmd === "view") {
    view(file, num("--port") ?? 4173);
  } else if (cmd === "studio") {
    studio(file, num("--port") ?? 4174);
  } else if (cmd === "new") {
    if (existsSync(file)) die(`${file} already exists. Pick another folder name`);
    const who = opt("--with") ?? "maru";
    const source = [resolve("characters", `${who}.json`), resolve(HOME, "characters", `${who}.json`)].find((f) => existsSync(f));
    if (!source) die(`new: no character "${who}". Looked for characters/${who}.json here and in Tenten's own characters (maru, koten, tenbo, piyo, moku, clawd)`);
    const cast = JSON.parse(readFileSync(source, "utf8"));
    delete cast.about;
    const root = cast.parts[0];
    const drawings = Object.keys(root.frames);
    const [w, h] = [root.frames[drawings[0]][0].length, root.frames[drawings[0]].length];
    // standing on the ground line of the background below, in the middle
    root.scale ??= who === "clawd" ? 4 : 3; // a character file may carry the scale that suits it
    root.at = [Math.round((200 - w * root.scale) / 2), 122 - h * root.scale];
    if (drawings.includes("idle") && drawings.includes("parpadeo")) {
      // alive from the first look: it breathes and blinks
      const breath = drawings.includes("respira") ? [{ t: 1.2, frame: "respira" }, { t: 1.8, frame: "idle" }] : [];
      root.keys = [{ t: 0, frame: "idle" }, ...breath, { t: 2.8, frame: "parpadeo" }, { t: 2.96, frame: "idle" }];
    } else root.sway = [{ axis: "y", amp: 1, period: 2 }];
    mkdirSync(file, { recursive: true });
    writeFileSync(resolve(file, "cast.json"), formatCast(cast));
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

export default scene({ width: 200, height: 150, loop: LOOP, fps: 25, tone, dots: halftone(4),${isDark(root.frames[drawings[0]], cast.palette) ? ' bg: "#f3f2ee", ink: "#1a1a1a",' : ""} cast: cast as unknown as Cast });
`,
    );
    done(`${bold(file)} is ready, with ${who} in it ${dim("(scene.ts and cast.json)")}`, [["watch it", `tenten view ${file}`], ["judge it", `tenten look ${file}`], ["retouch it", `tenten studio ${file}`]], portrait(source));
  } else if (cmd === "character") {
    const out = file.endsWith(".json") ? file : `characters/${file}.json`;
    const name = basename(out).replace(/\.json$/, "");
    if (existsSync(out)) die(`${out} already exists. Pick another name`);
    // a plain blob looking right, the same in every pose: the drawings are yours to make
    const blob = ["................", "................", "................", "................", "....bbbbbbbb....", "...bbbbbbbbbb...", "...bbbbbbbebb...", "...bbbbbbbbbb...", "...bllllllbbb...", "...bllllllbbb...", "...bbbbbbbbbb...", "....bb....bb....", "....bb....bb...."];
    const poses = ["idle", "respira", "parpadeo", "mira-lado", "feliz", "sorpresa", "triste", "agachada", "aire", "corre-a", "corre-b", "duerme-1", "duerme-2"];
    mkdirSync(dirname(resolve(out)), { recursive: true });
    writeFileSync(
      out,
      formatCast({
        about: `${name} is … (who it is, what it does that no one else does, which drawings are its own, what scale suits it).`,
        palette: { b: "#8aa7c4", l: "#dbe6f0", e: "#1c1710" },
        parts: [{ name, at: [0, 0], frames: Object.fromEntries(poses.map((p) => [p, blob])) }],
      }),
    );
    done(`${bold(out)} is ready: ${poses.length} drawings of 16×13, all this blob for now`, [["draw it", `tenten studio ${out}`], ["check it", `tenten sheet ${out}`], ["use it", `tenten new scenes/first --with ${name}`]], portrait(out));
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
    // a dark character on the dark sheet would be eyes in the night: give it paper
    const paper = isDark(root.frames[names[0]], src.palette);
    const bg = opt("--bg") ?? (paper ? "#e9e6df" : "#1a1919");
    const sheet = scene({ width: perRow * (w + 4) + 4, height: rows * (h + 5) + 4, loop: 1, fps: 1, bg, cast: { palette: { ...src.palette, "~": paper ? "#b9b4aa" : "#3a3a3a" }, parts: [ground, ...parts] } });
    const out = resolve(opt("-o") ?? `out/${basename(file).replace(/\.json$/, "")}.sheet.png`);
    mkdirSync(dirname(out), { recursive: true });
    await exportScene(sheet, out, { scale: num("--scale") ?? Math.max(2, Math.floor(1400 / sheet.width)) });
    console.log(`${fancy ? good("✓") + " " : ""}${bold(out)}\n${dim(`${w}×${h} px, ${names.length} drawings, ${perRow} per row, left to right, top to bottom:`)}`);
    for (let r = 0; r < rows; r++) console.log(`  ${dim(`row ${r + 1}:`)} ${names.slice(r * perRow, (r + 1) * perRow).join(", ")}`);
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
      const took = dim(`(${Math.round(performance.now() - started)} ms)`);
      // warnings carry an arrow: they are the lines to read
      console.log(`${fancy ? good("✓") + " " : ""}${bold(out)}  ${took}\n${notes.map((n) => (n.includes("←") ? n.replace(/←.*/, (m) => bad(m)) : soft(n))).join("\n")}`);
    } else {
      const out = opt("-o") ?? die(`export needs -o with a file ending in .gif, .mp4 or .png\n\n${USAGE}`);
      mkdirSync(dirname(resolve(out)), { recursive: true });
      const info = await exportScene(scene, resolve(out), { scale: num("--scale"), at: num("--at"), loops: num("--loops") });
      console.log(`${fancy ? good("✓") + " " : ""}${bold(resolve(out))}  ${soft(info)}  ${dim(`(${Math.round(performance.now() - started)} ms)`)}`);
    }
  }
} catch (e) {
  die((e as Error).message);
}
