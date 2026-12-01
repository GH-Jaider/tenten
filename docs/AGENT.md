# Making a Tenten scene

Tenten makes short looping animations: a flat pixel-art character, optionally
over a background of living dots. You write a scene, look at it as an image,
and fix what you see. Look often; do not reason about pixels blind.

## A scene

A folder with `scene.ts`, which default-exports `scene({...})`:

```ts
import { scene, type Cast } from "#tenten";
import cast from "./cast.json" with { type: "json" };

export default scene({ width: 66, height: 30, loop: 6, fps: 25, cast: cast as unknown as Cast });
```

- `width`, `height`: canvas in art pixels. Small canvas = big character.
- `loop`: seconds until everything repeats exactly. Every period you use must
  fit a whole number of times in it (the error tells you which values fit).
- `cast`: the characters, as data. Parts with drawings and motion.
- `tone` (optional): the background, as code. Leave it out for no background.
- `dots`, `bg`, `ink` (optional): how the tone becomes dots, and the colors.

The types are the manual. Read them before writing:
`src/core/scene.ts`, `src/core/cast.ts`, `src/core/dots.ts`, `src/core/rand.ts`.

## The cast

A character is parts. A part has drawings (`frames`: rows of palette keys,
`.` is transparent; all the drawings of one part share one size) and motion.
A part with a `parent` rides on it. Later parts cover earlier ones: draw
order is the only layering. All motion is by whole art pixels.

**The timeline: `keys`.** Each key says "at second `t`, show this drawing
and/or be at this offset". Drawing and position are two separate tracks
written in one list:

```json
{ "name": "apple", "at": [40, 10], "frames": { "red": ["RR", "RR"] },
  "keys": [
    { "t": 0,    "frame": "red", "at": [0, 0] },
    { "t": 2,    "at": [0, 0] },
    { "t": 2.56, "at": [0, 30], "ease": "in" },
    { "t": 2.64, "frame": "none" },
    { "t": 5.04, "frame": "red", "at": [0, 0], "ease": "hold" }
  ] }
```

That apple waits 2 s, falls 30 px speeding up, vanishes, and is back on the
branch at 5.04 s. Rules worth knowing:

- The part glides between keys that have an `at`. A key with only `frame`
  changes the drawing without disturbing the glide.
- `ease` is how it ARRIVES at that key's `at`: `linear` (default), `in`
  (starts slow: a fall), `out` (ends slow: a throw, a settle), `inout`, and
  `hold` = stay where it was until this very moment, then jump here. For
  stepped pose changes, put `hold` on each key.
- Both tracks wrap around the loop: after the last key the part glides back
  to the first, and before its first `frame` key it shows the last one. Give
  the key at `t: 0` both `frame` and `at` and there is nothing to wonder about.
- Offsets are in art pixels, whatever the part's scale. Frame `"none"` hides the part.
- Times are plain seconds, so parts stay in sync by sharing the same numbers.
  A frame lasts 1/fps (0.04 s at 25 fps): put short events on multiples of
  it, or a one-frame pose can be skipped.
- Happens several times per loop: write it once and set `"repeat": 4`.
- Many alike, staggered (rain, confetti): same keys, different `"delay"`
  (the keys' own times do not change; the whole list just starts later).
- Hidden most of the loop: first key `{ "t": 0, "frame": "none" }`, then show
  it, move it, and hide it again. Put `"ease": "hold"` on the key that brings
  it back to the start, or it will glide home in plain sight.
- For an arc, add a key at the top.

**What never stops:** `sway` (back and forth: breathing, bobbing) and `rock`
(tilts like a boat; a part riding on it shifts up and down with it). Both
count in art pixels whatever the scale: `amp: 1` goes one pixel each way.
They add to the keys.

**Size:** `"scale": 2` on a root part draws it and everything riding on it at
2 art pixels per drawing pixel; children keep their `at` in the parent's
drawing pixels, so nothing else changes. Only drawings grow: motion stays
in fine art pixels. Use it so the character is chunky
while small things (drops, sparks, a line), left at scale 1, stay fine. Do not
make a prop finer than the character it belongs to unless it is meant to be
thin (a line, rain).

**Layers:** parts are drawn in list order; `"z": -1` sends one behind
(a basket behind the arm that holds it), `"z": 1` in front. Any number works,
and it applies to that part only, not to what rides on it. To pass something
through a prop (an apple into a basket), split the prop: back, apple, front.
**Mirror:** `"flip": true` draws a part left to right, so one arm serves both sides.
**Turn:** `"turn": 1` lays a part on its side (quarter turns clockwise: 0–3);
a key can change it, `{ "t": 0.88, "turn": 0, "at": [58, 47], "ease": "hold" }`.
The top-left corner stays where `at` puts it, so move it in the same key.
There is no finer rotation: for a tilt, draw it.
**Anchors:** name points on a drawing, `"anchors": { "hand": [15, 7] }`, or
one point per drawing when it moves with the pose, `"anchors": { "spout":
{ "level": [11, 8], "pour": [13, 12] } }`. Three things use them:

- a child hangs from one: `"parent": "can.spout"`;
- a **line** joins two, whatever they are doing:
  `{ "name": "string", "line": { "from": "tip", "to": "float.top", "color":
  "W", "length": 50 } }`. `length` makes it hang slack when the ends are
  close and pull taut when they are apart (or give a fixed `sag`); `width`
  thickens it. A rod is a line from a hand to a keyed, invisible 1×1 part
  for its tip; the fishing line is another from that tip to the float. Both
  ends must be defined above the line. See `scenes/pesca`;
- code finds them with `locate` (below) instead of magic numbers.

`characters/` also has maru the frog (34 drawings), koten and tenbo, each
one part whose drawings you time with keys; see `scenes/mosca`.

`characters/clawd.json` is a plain Clawd (body 16×14, eyes, two arm nubs):
copy its palette and parts into your cast, move the root with `at`, add
`"scale": 2` to the root for a big one. It is a starting point: redraw him
freely to match a reference (shaded head band, wider arms, a snout).

A child follows its parent's position, not its drawing. When a squashed
drawing sits lower, give the body an anchor with one point per drawing
(`"anchors": { "face": { "body": [2, 3], "squash": [2, 4] } }`) and hang the
eyes from it (`"parent": "clawd.face"`): they follow by themselves.

**Data first.** Keep the cast in `cast.json`; a human retouches that file.
When some drawings are easier to compute than to type (a line between two
moving points, twenty drops), keep the hand-drawn parts in `cast.json` and
add the computed ones in `scene.ts`:

```ts
const full: Cast = { palette: { ...base.palette, W: "#ffffff" }, parts: [...base.parts, ...drops] };
```

**Smooth motion** is the difference between alive and stiff. Three rules:

1. *A fine canvas and a scaled character.* Offsets, sway and rock count in
   art pixels whatever the scale, so on a 200-px canvas a Clawd at `scale: 4`
   moves a quarter of his own block at a time. On a 50-px canvas at scale 1
   the same hop is four big jumps. Aim for a canvas around 200 px wide and a
   scale of 2 to 4; use `fps: 25`.
2. *Glide, with the right ease.* Going up: `out`. Coming down: `in`. Settling
   or swinging: `inout`. Keep `hold` for things that truly snap (a blink, a
   change of drawing). A jump is: sink a little (`inout`), up (`out`), down
   (`in`), a 1–2 px overshoot, back.
3. *Overlap.* Arms, a basket, eyes arrive a beat after the body and overshoot
   a pixel or two. Add a slow `sway` of 1 px so nothing is ever frozen.

For a change of shape, an action of 1 second wants around 8 drawings, not 3. If a loop changes something (a leaf grows), undo
it quickly near the end rather than rewinding slowly.

## The background

`tone(x, y, t)` returns luminance 0..1 at an art-pixel position and time (in
seconds; `t / loop` is loop progress); it becomes dot size. Make it depend on
`t` so it lives: `twinkle` for glitter, `orbit` to drift a texture and bring
it back, `noise2` for texture. Shapes can be cut out of the dots (return 0)
or drawn with them (return more). The background is always behind the cast.

Styles and what a tone value gives:

| | `TERMINAL` (default) | `halftone(pitch)` |
|---|---|---|
| grid | 1 px across, 1.5 down | `pitch` px, square; dot centers at (i+½)·pitch |
| below 0.1 | nothing | nothing |
| 0.2–0.45 | fine, sparse dots | smallest dot (0.2), small (0.4) |
| 0.5–0.7 | dense dots | medium (0.6) |
| 0.85–1 | fused into bright bars | large (0.8), touching (1) |

`halftone(2, "square")` gives square dots. `{ ...halftone(4), size: 0.6 }`
shrinks every dot for a faint grid. Light paper look: `bg: "#f3f2ee", ink:
"#1a1a1a"`, where tones above 0.6 already look heavy. With a `scale: 2`
character, a pitch of 2 puts one dot per character block; a pitch of 1 is
finer and denser. Look at the reference to choose.

When code must know where a part is (rain that stops at an umbrella, rings
where a float lands, a line from a hand to a float): `const where =
locate(cast, LOOP)`, then `where("umbrella", t)` gives `{ x, y, w, h, frame,
hidden }` (top-left corner and size in art pixels, the drawing on show), and
`where("can.spout", t)` the position of a named anchor. `frame` and `hidden`
also tell you WHEN something happened. One source of truth; do not copy
positions and times by hand. Work in art pixels throughout.

Everything is imported from `"#tenten"`: `scene`, `locate`, `pose`,
`TERMINAL`, `halftone`, `noise2`, `hash2`, `twinkle`, `orbit`, `smoothstep`,
`clamp`, and the types `Cast`, `Part`, `Key`.

## Start

```
node src/node/cli.ts new <folder>          a scene with Clawd in it, ready to change
node src/node/cli.ts trace picture.png --grid x,y,cell --size cols,rows
```

`trace` reads pixel art off a picture when you have a reference to copy: say
where the first cell is and how big a cell is, and it prints the palette and
the drawing rows to paste into `cast.json`.

## Look, then fix

```
node src/node/cli.ts look <folder>/scene.ts [--ref image.png] [--at s] [--focus part|x,y,w,h] [--from s --to s --n 8]
node src/node/cli.ts export <folder>/scene.ts -o <folder>/out.gif
```

`look` writes one PNG (path printed) and a few lines of text: a frame at
`--at`, the reference beside it, where the background moves, a zoomed detail,
and a large strip of frames where purple marks where the cast was one tile
earlier. `--focus arm` aims the strip and the detail at one part and what
rides on it, leaving the other parts out of the strip; `--focus 30,40,24,20`
aims at a region. `--from/--to/--n` choose the moments; fewer tiles are
bigger. To study one action: `--focus <part> --from 2 --to 3 --n 6`. The text
lists what each part does and the biggest jump in one frame, which is fine
for a hold or a fast fall and otherwise points at a bad loop seam. Always
pass `--focus` when checking an action; without it the tiles are small.
`export` picks a size near 1150 px wide; `--scale n` sets it.

Looks cost time: plan the scene, write it whole, then look. Three or four
looks should be enough.

## Examples

- `scenes/libros` — no background; blink, glasses slipping, a book lifted.
- `scenes/lago` — TERMINAL background: moon, pines cut out, glitter; a boat
  that rocks, a 17-drawing rowing stroke with `repeat`.
- `scenes/chispa` — light painting: the tone asks `locate` where the
  sparkler's tip has just been and makes the dots glow there. The stick is a
  `line` to an invisible keyed tip.
- `scenes/pesca` — a rod and a fishing line as `line` parts; rings in the
  water where the float is.
- `scenes/confeti` — a flip in the air with `turn`, then a burst: 44 pieces
  thrown from both hands on arcs (a key at the top of each), all data.
- `scenes/canasta` — light paper, dark dots. A small story in keys: run,
  catch, run, catch, an apple bounces off his head. An invisible "rig" part
  carries him sideways while his own keys do the hops.
- `scenes/halfpipe` — square dots; a pendulum ride that leaves the pipe and
  spins in the air; the dots light up under the skater.
- `scenes/mosca` — maru, an own character: one part, many drawings.

A human retouches `cast.json` in the Studio (`node src/node/cli.ts studio
<folder>/scene.ts`): pixels, parts and keys. Keep drawings there so they can.

References for the house style are in `docs/refs/`.
