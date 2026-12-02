// Builds the website into _site/: the pages in site/, plus the core and a
// handful of scenes turned into plain JavaScript, so the browser plays the
// real scenes with the real renderer. GitHub Pages publishes _site/.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { dirname, join } from "node:path";

process.removeAllListeners("warning"); // stripTypeScriptTypes is flagged experimental

const root = join(import.meta.dirname, "..");
const out = join(root, "_site");

/** Scenes the site plays (folders under scenes/). Only our own characters. */
const SCENES = [
  "presentacion", "luciernaga",
  "maru-lago", "maru-pesca", "maru-libros", "maru-chispa", "maru-confeti", "maru-canasta", "maru-halfpipe", "mosca",
];
const CHARACTERS = ["maru", "koten", "tenbo", "piyo", "moku"];

const js = (ts) =>
  stripTypeScriptTypes(ts)
    // a JSON import becomes a module next to it: not every browser imports JSON
    .replace(/(["'])(\.{1,2}\/[^"']+\.json)\1\s*with\s*\{\s*type:\s*["']json["']\s*\}/g, '"$2.js"')
    .replace(/(\bfrom\s+["']|\bimport\s+["']|\bimport\(\s*["'])(\.{1,2}\/[^"']+)\.ts(["'])/g, "$1$2.js$3");

function put(file, text) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

/** Copies a folder of scene sources as JavaScript. */
function scenes(from, to) {
  for (const name of readdirSync(from)) {
    const src = join(from, name);
    if (statSync(src).isDirectory()) scenes(src, join(to, name));
    else if (name.endsWith(".ts")) put(join(to, name.replace(/\.ts$/, ".js")), js(readFileSync(src, "utf8")));
    else if (name.endsWith(".json")) put(join(to, name + ".js"), `export default ${JSON.stringify(JSON.parse(readFileSync(src, "utf8")))};\n`);
  }
}

rmSync(out, { recursive: true, force: true });
cpSync(join(root, "site"), out, { recursive: true });
for (const name of readdirSync(join(root, "src", "core"))) {
  if (name.endsWith(".ts")) put(join(out, "core", name.replace(/\.ts$/, ".js")), js(readFileSync(join(root, "src", "core", name), "utf8")));
}
for (const name of SCENES) scenes(join(root, "scenes", name), join(out, "scenes", name));
for (const name of CHARACTERS) {
  put(join(out, "characters", `${name}.json`), JSON.stringify(JSON.parse(readFileSync(join(root, "characters", `${name}.json`), "utf8"))));
}
put(join(out, ".nojekyll"), "");
console.log(`_site/: ${SCENES.length} scenes, ${CHARACTERS.length} characters`);
