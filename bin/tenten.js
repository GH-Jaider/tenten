#!/usr/bin/env node
// In the repository the .ts files run as they are. Installed under
// node_modules, Node will not run TypeScript, so the built copy is used.
import { existsSync } from "node:fs";
import { sep } from "node:path";

const installed = import.meta.dirname.split(sep).includes("node_modules");
const built = new URL("../dist/node/cli.js", import.meta.url);
if (installed && !existsSync(built)) {
  console.error("tenten: dist/ is missing. Run `npm run build` in the tenten folder.");
  process.exit(1);
}
await import(installed ? built.href : new URL("../src/node/cli.ts", import.meta.url).href);
