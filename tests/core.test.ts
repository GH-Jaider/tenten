import assert from "node:assert/strict";
import { test } from "node:test";
import { checkCast, encodeGif, locate, pose, render, scene, toRGBA, type Cast, type Part } from "../src/core/index.ts";
import { decodePng, encodePng } from "../src/node/png.ts";
import { formatCast } from "../src/node/studio.ts";

const box = (name: string, extra: Partial<Part> = {}): Part => ({ name, at: [10, 10], frames: { a: ["AA", "AA"], b: ["A.", ".A"] }, ...extra });
const cast = (...parts: Cast["parts"]): Cast => ({ palette: { A: "#ff0000", W: "#ffffff" }, parts });
const at = (c: Cast, name: string, t: number, loop = 4) => pose(c, t, loop).find((p) => p.part.name === name)!;

test("a part glides between keys in whole pixels and back to the first", () => {
  const c = cast(box("p", { keys: [{ t: 0, at: [0, 0] }, { t: 2, at: [10, 0] }] }));
  assert.equal(at(c, "p", 0).x, 10);
  assert.equal(at(c, "p", 1).x, 15);
  assert.equal(at(c, "p", 2).x, 20);
  assert.equal(at(c, "p", 3).x, 15); // on its way back: the loop closes
});

test("hold waits and then jumps; in starts slow", () => {
  const held = cast(box("p", { keys: [{ t: 0, at: [0, 0] }, { t: 2, at: [10, 0], ease: "hold" }] }));
  assert.equal(at(held, "p", 1.9).x, 10);
  assert.equal(at(held, "p", 2).x, 20);
  const fall = cast(box("p", { keys: [{ t: 0, at: [0, 0] }, { t: 2, at: [0, 16], ease: "in" }] }));
  assert.equal(at(fall, "p", 1).y, 14); // a quarter of the way at half time
});

test("a frame-only key changes the drawing without stalling the glide", () => {
  const c = cast(box("p", { keys: [{ t: 0, frame: "a", at: [0, 0] }, { t: 1, frame: "b" }, { t: 2, at: [10, 0] }] }));
  assert.equal(at(c, "p", 1).x, 15);
  assert.equal(at(c, "p", 1).frameName, "b");
  assert.equal(at(c, "p", 0.5).frameName, "a");
});

test("none hides, and the drawing track wraps around the loop", () => {
  const c = cast(box("p", { keys: [{ t: 1, frame: "a" }, { t: 3, frame: "none" }] }));
  assert.equal(at(c, "p", 0).frame, null); // before its first key: the last one
  assert.equal(at(c, "p", 2).frameName, "a");
});

test("repeat plays the keys several times; delay starts them late", () => {
  const c = cast(box("p", { repeat: 2, delay: 0.5, keys: [{ t: 0, at: [0, 0] }, { t: 1, at: [8, 0], ease: "hold" }] }));
  assert.equal(at(c, "p", 0.5).x, 10);
  assert.equal(at(c, "p", 1.5).x, 18);
  assert.equal(at(c, "p", 2.5).x, 10);
  assert.equal(at(c, "p", 3.5).x, 18);
});

test("scale enlarges drawings only: keys and sway still move one art pixel", () => {
  const c = cast(box("big", { scale: 2, sway: [{ axis: "y", amp: 1, period: 4 }] }), box("kid", { parent: "big", at: [3, 1] }));
  const keyed = cast(box("big", { scale: 4, keys: [{ t: 0, at: [0, 0] }, { t: 2, at: [3, 0] }] }));
  assert.equal(at(keyed, "big", 2).x, 13);
  const kid = at(c, "kid", 0);
  assert.deepEqual([kid.x, kid.y, kid.scale, kid.w], [16, 12, 2, 4]);
  assert.equal(at(c, "big", 1).y, 11); // one art pixel, not two
});

test("turn lays a drawing on its side and anchors follow", () => {
  const tall: Part = { name: "t", at: [0, 0], frames: { a: ["A.", "A.", "AA"] }, turn: 1, anchors: { foot: [1, 2] } };
  const p = at(cast(tall), "t", 0);
  assert.deepEqual(p.frame, ["AAA", "A.."]);
  assert.deepEqual([p.w, p.h], [3, 2]);
  const where = locate(cast(tall), 4)("t.foot", 0);
  assert.deepEqual([where.x, where.y], [0, 1]);
});

test("a line joins two anchors and hangs when it has slack", () => {
  const c = cast(
    box("a", { at: [0, 0], anchors: { tip: [1, 1] } }),
    box("b", { at: [20, 0], anchors: { tip: [0, 1] } }),
    { name: "taut", line: { from: "a.tip", to: "b.tip", color: "W" } },
    { name: "slack", line: { from: "a.tip", to: "b.tip", color: "W", length: 30 } },
  );
  const taut = at(c, "taut", 0);
  assert.deepEqual([taut.x, taut.y, taut.w, taut.h], [1, 1, 20, 1]);
  assert.ok(at(c, "slack", 0).h > 5);
});

test("a child can hang from an anchor that changes with the drawing", () => {
  const can = box("can", { anchors: { spout: { a: [1, 0], b: [0, 1] } }, keys: [{ t: 0, frame: "a" }, { t: 2, frame: "b" }] });
  const c = cast(can, box("drop", { parent: "can.spout", at: [0, 0] }));
  assert.deepEqual([at(c, "drop", 0).x, at(c, "drop", 0).y], [11, 10]);
  assert.deepEqual([at(c, "drop", 2).x, at(c, "drop", 2).y], [10, 11]);
});

test("errors say what, where and how to fix", () => {
  const bad = (c: Cast, loop = 4) => { try { checkCast(c, loop); } catch (e) { return (e as Error).message; } return ""; };
  assert.match(bad(cast(box("p", { sway: [{ axis: "y", amp: 1, period: 3 }] })), 8), /period 3s does not fit the 8s loop\. Use 2\.6667/);
  assert.match(bad(cast(box("p", { frames: { a: ["AA", "A"] } }))), /row 1 is 1 wide, expected 2/);
  assert.match(bad(cast(box("p", { frames: { a: ["AZ"] } }))), /uses "Z", which is not in the palette/);
  assert.match(bad(cast(box("kid", { parent: "mum" }))), /no part "mum" is defined above it/);
  assert.match(bad(cast(box("p", { keys: [{ t: 2, at: [0, 0] }, { t: 1, at: [1, 0] }] }))), /Keys go in order of time/);
  assert.match(bad(cast(box("p", { keys: [{ t: 0, frame: "zz" }] }))), /Frames: a, b \(or "none" to hide\)/);
  assert.match(bad(cast(box("a"), { name: "l", line: { from: "a.tip", to: "a", color: "W" } })), /has no anchor "tip"/);
  assert.equal(bad(cast(box("p"))), "");
});

test("a scene renders the same frame twice, loops, and encodes", () => {
  const s = scene({ width: 24, height: 16, loop: 2, fps: 12.5, tone: (x, y, t) => 0.4 + 0.3 * Math.sin(x + t * Math.PI), cast: cast(box("p", { sway: [{ axis: "x", amp: 2, period: 2 }] })) });
  const a = render(s, 0.4, 3);
  assert.deepEqual(a.pixels, render(s, 0.4, 3).pixels);
  assert.deepEqual(a.pixels, render(s, 2.4, 3).pixels);
  const gif = encodeGif([a, render(s, 0.48, 3)], s.fps);
  assert.equal(new TextDecoder().decode(gif.subarray(0, 6)), "GIF89a");
  const png = decodePng(encodePng(a.width, a.height, toRGBA(a)));
  assert.deepEqual([png.width, png.height], [72, 48]);
  assert.deepEqual(png.rgba, toRGBA(a));
});

test("the Studio writes cast.json one row and one key per line, losing nothing", () => {
  const c = cast(box("p", { keys: [{ t: 0, at: [0, 0] }, { t: 1.52, frame: "b", at: [3, -1], ease: "hold" }] }));
  const text = formatCast(c);
  assert.deepEqual(JSON.parse(text), c);
  assert.match(text, /\{ "t": 1\.52, "frame": "b", "at": \[ ?3, -1 ?\], "ease": "hold" \}/);
  assert.match(text, /"at": \[10, 10\]/);
});
