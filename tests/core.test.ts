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

test("moves add to the position: a jump arcs and lands, go travels and stays, swing and orbit loop", () => {
  const jump = cast(box("p", { moves: [{ do: "jump", t: 1, dur: 1, height: 12, to: [8, 0] }] }));
  assert.deepEqual([at(jump, "p", 0.5).x, at(jump, "p", 0.5).y], [10, 10]);
  assert.deepEqual([at(jump, "p", 1.5).x, at(jump, "p", 1.5).y], [14, -2]); // the top of the arc
  assert.deepEqual([at(jump, "p", 3).x, at(jump, "p", 3).y], [18, 10]); // it stays where it landed
  const bounce = cast(box("p", { moves: [{ do: "jump", t: 0, dur: 1, height: 20, bounces: 1 }] }));
  assert.ok(at(bounce, "p", 1.3).y < 10 && at(bounce, "p", 1.3).y > at(bounce, "p", 0.5).y); // a smaller hop
  const go = cast(box("p", { moves: [{ do: "go", t: 0, dur: 2, to: [20, 0], ease: "linear" }, { do: "go", t: 2, dur: 2, to: [-20, 0], ease: "linear" }] }));
  assert.deepEqual([at(go, "p", 1).x, at(go, "p", 2).x, at(go, "p", 3).x], [20, 30, 20]);
  const swing = cast(box("p", { moves: [{ do: "swing", every: 4, length: 20, angle: 90 }] }));
  assert.deepEqual([at(swing, "p", 1).x, at(swing, "p", 1).y], [30, -10]); // out to the side, as high as the pivot
  assert.deepEqual([at(swing, "p", 0).x, at(swing, "p", 0).y], [10, 10]);
  const orbit = cast(box("p", { moves: [{ do: "orbit", every: 4, radius: [6, 3] }] }));
  assert.deepEqual([at(orbit, "p", 0).x, at(orbit, "p", 1).y, at(orbit, "p", 2).x], [16, 13, 4]);
  assert.throws(() => checkCast(cast(box("p", { moves: [{ do: "jump", t: 3.8, dur: 1, height: 4 }] })), 4), /does not fit/);
  assert.throws(() => checkCast(cast(box("p", { moves: [{ do: "spin" } as never] })), 4), /Moves: jump, go, shake/);
});

test("an emitter is a function of time: bursts fly and fall, streams follow their source, the loop closes", () => {
  const burst = cast({ name: "e", emit: { from: [50, 50], colors: ["A", "W"], count: 10, life: 1, burst: [1], speed: 20, angle: 0 } });
  assert.equal(at(burst, "e", 0.5).frame, null); // nothing before the burst
  const up = at(burst, "e", 1.5);
  assert.equal(up.y, 40); // straight up at 20 px/s for half a second
  assert.equal(at(burst, "e", 2.1).frame, null); // all dead
  const src = box("p", { keys: [{ t: 0, at: [0, 0] }, { t: 2, at: [40, 0] }], anchors: { tip: [1, 1] } });
  const stream = cast(src, { name: "e", emit: { from: "p.tip", colors: ["W"], count: 40, life: 0.5 } });
  const trail = at(stream, "e", 2);
  assert.ok(trail.w > 5 && trail.x + trail.w <= 52 + 1); // a trail behind the moving tip
  assert.deepEqual(at(stream, "e", 0.3).frame, at(stream, "e", 4.3).frame); // same thing one loop later
  const hidden = cast(box("p", { keys: [{ t: 0, frame: "none" }] }), { name: "e", emit: { from: "p", colors: ["W"], count: 10, life: 1 } });
  assert.equal(at(hidden, "e", 2).frame, null); // a hidden source emits nothing
  assert.throws(() => checkCast(cast({ name: "e", emit: { from: "nobody", colors: ["W"], count: 3, life: 1 } }), 4), /no part "nobody"/);
  assert.throws(() => checkCast(cast({ name: "e", emit: { from: [0, 0], colors: ["Z"], count: 3, life: 1 } }), 4), /not in the palette/);
  render(scene({ width: 60, height: 60, loop: 4, fps: 10, cast: burst }), 1.5, 1);
});

test("a key can mirror a part; particles can be streaks born along a line", () => {
  const c = cast(box("p", { frames: { a: ["A.", "A."] }, keys: [{ t: 0, flip: false }, { t: 2, flip: true }] }));
  assert.deepEqual(at(c, "p", 1).frame, ["A.", "A."]);
  assert.deepEqual(at(c, "p", 3).frame, [".A", ".A"]);
  const rain = cast({ name: "e", emit: { from: [50, 0], colors: ["W"], count: 40, life: 4, spread: [40, 0], shape: [1, 3] } });
  const r = at(rain, "e", 1);
  assert.equal(r.h, 3); // every drop three tall, all on one row
  assert.ok(r.w > 40);
  assert.throws(() => checkCast(cast(box("a"), box("b"), { name: "l", line: { from: "a", to: "b", color: "W", z: 1 } as never }), 4), /beside/);
});

test("a swing can point any way at rest, and keeps its length from the pivot", () => {
  const wand = cast(box("p", { at: [30, 10], moves: [{ do: "swing", every: 4, length: 20, angle: 90, rest: 90 }] }));
  // rest: 20 px right of a pivot at (10, 10); a quarter loop later it points straight up
  assert.deepEqual([at(wand, "p", 0).x, at(wand, "p", 0).y], [30, 10]);
  assert.deepEqual([at(wand, "p", 1).x, at(wand, "p", 1).y], [10, -10]);
  for (const t of [0.3, 0.7, 1.9, 2.6, 3.3]) assert.ok(Math.abs(Math.hypot(at(wand, "p", t).x - 10, at(wand, "p", t).y - 10) - 20) < 1.5);
});
