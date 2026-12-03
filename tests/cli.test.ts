// The commands a newcomer runs first, in an empty folder.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

const CLI = resolve(import.meta.dirname, "../src/node/cli.ts");
const env = { ...process.env, NO_COLOR: "1", FORCE_COLOR: "" };
const folder = mkdtempSync(join(tmpdir(), "tenten-"));
const run = (...args: string[]): string => execFileSync("node", [CLI, ...args], { cwd: folder, env, encoding: "utf8" });
const fail = (...args: string[]): string => spawnSync("node", [CLI, ...args], { cwd: folder, env, encoding: "utf8" }).stderr;

test("the overview lists every command and says what comes next", () => {
  const out = run();
  for (const name of ["init", "new", "character", "view", "look", "sheet", "studio", "export", "trace"]) assert.match(out, new RegExp(`^  ${name}\\b`, "m"));
  assert.match(out, /next\s+tenten init/);
});

test("help of a command shows its options; a typo gets a suggestion", () => {
  assert.match(run("help", "look"), /--focus/);
  assert.match(fail("loook", "x"), /Did you mean tenten look/);
  assert.match(fail("new"), /needs <folder>/);
});

test("a character of one's own goes into a scene that looks and exports", () => {
  run("character", "gato");
  const gato = JSON.parse(readFileSync(join(folder, "characters/gato.json"), "utf8"));
  assert.equal(Object.keys(gato.parts[0].frames).length, 13);
  run("new", "scenes/a", "--with", "gato");
  const cast = JSON.parse(readFileSync(join(folder, "scenes/a/cast.json"), "utf8"));
  assert.equal(cast.parts[0].name, "gato");
  assert.ok(cast.parts[0].keys.length >= 3, "it breathes and blinks");
  // a scene can be named by its folder
  assert.match(run("look", "scenes/a"), /a\.look\.png/);
  run("export", "scenes/a", "-o", "out/a.png");
  assert.ok(existsSync(join(folder, "out/a.png")));
  assert.match(run(), /next\s+tenten view scenes\/a/);
});

test("new defaults to maru, takes a library character, and refuses an unknown one", () => {
  run("new", "scenes/b");
  assert.equal(JSON.parse(readFileSync(join(folder, "scenes/b/cast.json"), "utf8")).parts[0].name, "maru");
  run("new", "scenes/c", "--with", "koten");
  assert.match(fail("new", "scenes/d", "--with", "nadie"), /no character "nadie"/);
});
