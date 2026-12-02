// Turns src/core and src/node into plain JavaScript in dist/, for when Tenten
// is installed under node_modules, where Node refuses to run TypeScript.
// Inside this repository nothing needs it: the .ts files run as they are.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { dirname, join } from "node:path";

process.removeAllListeners("warning"); // stripTypeScriptTypes is flagged experimental

const root = join(import.meta.dirname, "..");
rmSync(join(root, "dist"), { recursive: true, force: true });
let count = 0;
for (const folder of ["core", "node"]) {
  for (const name of readdirSync(join(root, "src", folder))) {
    if (!name.endsWith(".ts")) continue;
    const js = stripTypeScriptTypes(readFileSync(join(root, "src", folder, name), "utf8"))
      // "./frame.ts" → "./frame.js" in imports and re-exports
      .replace(/(\bfrom\s+["']|\bimport\s+["']|\bimport\(\s*["'])(\.{1,2}\/[^"']+)\.ts(["'])/g, "$1$2.js$3");
    const out = join(root, "dist", folder, name.replace(/\.ts$/, ".js"));
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, js);
    count++;
  }
}
console.log(`dist/: ${count} files`);
