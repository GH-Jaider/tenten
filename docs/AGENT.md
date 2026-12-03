# Making a Tenten scene

Tenten makes short looping animations: a flat pixel-art character, optionally
over a background of living dots. You write a scene, look at it as an image,
and fix what you see. Look often; do not reason about pixels blind.

`tenten` is the command (inside the Tenten repository itself, run it as
`node src/node/cli.ts`). Paths like `scenes/`, `characters/`, `src/core/` and
`docs/refs/` are in Tenten's own folder: this file sits in its `docs/`.

## A scene

A folder with `scene.ts`, which default-exports `scene({...})`:

```ts
import { scene, type Cast } from "tenten";
import cast from "./cast.json" with { type: "json" };

export default scene({ width: 66, height: 30, loop: 6, fps: 25, cast: cast as unknown as Cast });
```

- `width`, `height`: canvas in art pixels (around 200 wide; see Staging).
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

**Named motions: `moves`.** Reach for these first; they are smooth by
construction and one line each. They add to each other and to the keys.

```json
"moves": [
  { "do": "go",    "t": 0.5, "dur": 1.5, "to": [60, 0], "step": 2 },
  { "do": "jump",  "t": 2.2, "dur": 0.5, "height": 14, "bounces": 1 },
  { "do": "shake", "t": 3,   "dur": 0.4, "by": 2 },
  { "do": "go",    "t": 3.6, "dur": 1.2, "to": [-60, 0], "step": 2 }
]
```

| move | what it does |
|---|---|
| `go` | travels `to` (an offset) in `dur` seconds and stays there. `step: 2` bobs at each footstep: a walk. `ease` defaults to `inout`. |
| `jump` | up `height` and down in an arc. With `to` it lands that far away (a throw, a leap). `bounces: 2` adds smaller hops on landing. |
| `shake` | rattles `by` pixels and dies away: a hit, a shiver, a no. `axis: "y"` for up and down. |
| `swing` | stays `length` px from a pivot and swings `angle` degrees each side of rest, `every` seconds. `rest` is where it points when still: 180 down (default: a pendulum, a lamp), 90 right, 0 up. The way to move the far end of anything rigid: a wand, a rod, a tail. |
| `orbit` | goes round a circle of `radius` (or `[rx, ry]`) `every` seconds: a fly buzzing (small and fast), a moon, a halo. |

`go`, `jump` and `shake` happen once, at `t`; `swing` and `orbit` never stop
(`every` must fit the loop). A travel leaves the part where it lands, so make
the travels of a loop add up to zero (go, then go back) or hide the part at
the seam. Moves say where a part is; which drawing it shows is still a key
(`{ "t": 2.2, "frame": "squash" }`). See `scenes/mosca` and `scenes/confeti`.

**Particles: `emit`.** Sparks, confetti, dust, drops, bubbles, snow: one
entry in `parts`, not forty parts.

```json
{ "name": "sparks", "emit": { "from": "wand.tip", "colors": ["W", "Y"],
  "count": 90, "life": 0.5, "speed": [8, 34], "gravity": 70, "blink": 0.16 } }
```

- `from`: `"part"`, `"part.anchor"` or a fixed `[x, y]`. A moving source
  leaves a trail; a hidden source emits nothing.
- `count` come out per loop, one after another (only `between: [1, 2.5]`
  seconds if you say so). With `burst: [2.2]` all `count` come out at once
  at that second: confetti, a splash, an explosion.
- `life` seconds each; `speed` px/s; `angle` in degrees, 0 up, 90 right
  (`[-30, 30]` is a fountain, default everywhere); `gravity` pulls down
  (negative floats up: bubbles, smoke); `size` of the square; `spread` px of
  scatter at birth, or `[across, down]`; `wobble` flutters sideways
  (confetti, snow); `shrink` makes them dwindle; `blink` makes them flicker;
  `shape: [1, 3]` makes streaks (rain), `[2, 1]` strips (confetti).
- `life`, `speed`, `angle` and `size` can be a range, `[8, 34]`: each
  particle picks its own. `shape` multiplies `size`: size 2 with
  `shape: [1, 3]` is 2 wide and 6 tall.
- Particles die when `life` runs out, not when they hit something: for rain
  that stops at the ground, `life` ≈ the fall's height ÷ `speed`.
- Squares only, at art-pixel size: keep them finer than the character
  (`size` 1–2 on a `scale: 2` character) unless they are confetti.

Rain or snow over the whole scene is an emitter with a fixed `from` at the
top middle and `spread: [half the width, 0]`. Rain that must miss an
umbrella: one emitter each side of it. Give `z` beside `emit`, not inside. See `scenes/chispa`, `scenes/confeti`,
`scenes/halfpipe`, `scenes/pesca`.

**The timeline: `keys`.** For everything the moves do not cover: changes of
drawing, and paths with their own shape. Each key says "at second `t`, show this drawing
and/or be at this offset". Drawing and position are two separate tracks
written in one list, one key per `t`: to change both at the same moment, put
`frame` and `at` in the same key. For something that falls, keys with
`"ease": "in"` speed up on the way down; `jump` with `to` lands at an even
pace.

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
- Many alike with drawings of their own, staggered (falling leaves): same
  keys, different `"delay"` (the keys' own times do not change; the whole
  list just starts later). Plain squares are an emitter, above.
- `repeat` and `delay` apply to a part's moves too.
- Hidden most of the loop: first key `{ "t": 0, "frame": "none" }`, then show
  it, move it, and hide it again. Put `"ease": "hold"` on the key that brings
  it back to the start, or it will glide home in plain sight.
- For an arc, use a `jump` move with `to`.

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
**Mirror:** `"flip": true` draws a part left to right, so one arm serves both
sides (its anchors are mirrored with it, so a prop that faces left can be
flipped and still be held right); a key can change it (`{ "t": 4, "flip": true }`) so a character walks
back facing the other way.
**Turn:** `"turn": 1` lays a part on its side (quarter turns clockwise: 0–3);
a key can change it, `{ "t": 0.88, "turn": 0, "at": [58, 47], "ease": "hold" }`.
The top-left corner stays where `at` puts it, so move it in the same key.
There is no finer rotation: for a tilt, draw it.
**Anchors:** name points on a drawing, `"anchors": { "hand": [15, 7] }`, or
one point per drawing when it moves with the pose, `"anchors": { "spout":
{ "level": [11, 8], "pour": [13, 12] } }`. Three things use them:

- a child hangs from one: `"parent": "can.spout"`. The child's own corner
  goes at that point plus its `at`, so to hang a basket by its handle at
  pixel [3, 0] from a hand, give it `"at": [-3, 0]`;
- a **line** joins two, whatever they are doing:
  `{ "name": "string", "line": { "from": "tip", "to": "float.top", "color":
  "W", "length": 50 } }`. `length` makes it hang slack when the ends are
  close and pull taut when they are apart (or give a fixed `sag`); `width`
  thickens it. A rod is a line from a hand to a keyed, invisible 1×1 part
  for its tip; the fishing line is another from that tip to the float. Both
  ends must be defined above the line. See `scenes/pesca`;
- code finds them with `locate` (below) instead of magic numbers.

`characters/` is the library of own characters, each ONE part with many
drawings of one size that you time with keys: maru the frog (34 drawings),
koten the shiba pup, tenbo the llama, piyo the chick and moku the little
cloud (17–18 each). All share these drawing names: `idle`, `respira`,
`parpadeo`, `mira-lado`, `feliz`, `sorpresa`, `triste`, `agachada`, `aire`,
`corre-a`, `corre-b`, `duerme-1`, `duerme-2`, plus a few of their own (their
`"about"` line says which, and what scale suits them). `tenten sheet
characters/koten.json` shows every drawing in one PNG. A run is `corre-a`
and `corre-b` alternating under a `go`; a jump is `agachada`, then `aire`
under a `jump`. All but maru face right: enter from the right with
`"flip": true` and turn with a key. See `scenes/mosca` and
`scenes/presentacion`.

### Making a character

`tenten character <name>` writes `characters/<name>.json` in the user's
folder: one part and the thirteen shared drawings, every one the same
placeholder blob. Making the character is redrawing them:

1. *Who it is, first.* One line: the animal or thing, its temper, and two or
   three things it does that are truly its own. Check them against the real
   creature: a shiba tilts its head, barks and wags; it does not faint like a
   goat. Those become its extra drawings and its `"about"` line.
2. *Size and palette.* 16×13 suits most (up to 20 wide; taller for a long
   neck). Every drawing has the same size: pad with `.`. Three to five
   colors: body, a lighter belly or face, a dark eye, one accent.
3. *`idle` before anything else.* It faces right, feet on the bottom row.
   One feature must say what it is at scale 3 (ears, a neck, a tuft, a
   tail). Run `tenten sheet characters/<name>.json` and look before going on (a
   dark character gets a paper sheet by itself; `--bg #hex` picks one).
4. *The rest come from `idle`, a few pixels apart.* `respira`: the body one
   row lower. `parpadeo`: eyes in the body color. `mira-lado`: pupils or
   head turned. `feliz`, `triste`, `sorpresa`: mouth, ears, tail, a taller
   or lower stance. `agachada` squashed, `aire` stretched with legs off the
   ground. `corre-a` and `corre-b`: legs apart, legs together. `duerme-1`
   and `duerme-2`: lying down, breathing. Feet stay on the bottom row in
   every standing drawing, or it slides when the drawings swap.
5. *Its own drawings*, as many as what it does needs (a sitting pose, a
   paw that reaches, a yawn), named in its language like the rest. Put
   `"scale": 4` on the part if 3 does not suit it: `tenten new --with`
   keeps it.
6. *Check and try.* `tenten sheet` once more: the set must read as one
   animal. Then `tenten new scenes/<x> --with <name>` puts it in a scene,
   breathing and blinking. The user retouches the drawings by hand with
   `tenten studio characters/<name>.json`.

A scene holds its own copy of the character: after changing the file, copy
the changed drawings into the casts that use it.

`characters/clawd.json` is Clawd (body 16×14, eyes, two arm nubs): copy its
palette and parts into your cast, move the root with `at`, set `"scale"` on
the root. Keep his body as it is: 16×14, square, four legs. A wider, taller
or rounder body stops being him. Poses are new drawings of the same size
(a squash one row lower, squinting eyes, a band of shade on the head).

`characters/props.json` has props drawn to his size, with anchors where they
are held: boat (`seat`), basket (`handle`, `inside`), apple, umbrella
(`grip`), pot (`soil`), sprout (`root`), watering-can (`handle`, `spout`),
book, float (`top`), cloud, star. Copy the part and the palette keys it
uses; recolor freely. Draw your own in the same grain: a prop for his hand
is 6–14 px, a thing he sits in about twice his width.

An arm is a 2×4 nub. To reach (up, out, holding something) do not slide the
nub away from the body, it comes off: draw two to four reaching drawings of
the arm, longer each time, and give it a `hand` anchor per drawing for what
it holds.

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

**Staging** is what most separates a good piece from a weak one:

- *Size.* Alone, the character fills a quarter to a third of the canvas
  width; in a landscape (a lake, a tree) a sixth is fine. On a 200-px canvas
  that is Clawd at scale 3–4, or 2 in a landscape.
- *Ground.* Everything stands on something: a line of dots, water, a floor.
  Feet, pots and puddles share that line.
- *Contact.* What is held touches the hand (hang it from the arm's `hand`
  anchor); what is sat in overlaps the body by a row or two.
- *Never empty, never frozen.* The character stays on stage for the whole
  loop and something of his moves all the time (a 1-px `sway`, a blink).
  Check the frame at `--at 0`: it is the poster.
- *Fill the setting the brief names.* Night on a lake wants a moon and a
  shore, not a bare horizon; a tree is drawn with dots in the tone.
- *One grain.* Props use the character's scale. Only particles and lines
  are finer.
- *Keep clear of the face.* Confetti, rain and props do not cross the eyes.
- *Bodies hold together.* A limb never leaves the body: an arm nub slides
  2 px at most, and reaches further only through longer drawings. A rigid
  thing keeps its length: a wand, a rod or an oar drawn as a `line` gets its
  far end from a `swing` (the tip is a 1×1 part whose parent is the hand
  anchor, `"at": [length, 0]`, `{ "do": "swing", "rest": 90, "length": …,
  "angle": … }`), never from free keys, or it stretches and shrinks. Only
  string, rope and line (`sag`, `length`) change shape. `look` prints a
  `←` line when a part comes off its parent or a straight line changes
  length: fix those before anything else. See `scenes/chispa`.

**Smooth motion** is the difference between alive and stiff. Three rules:

1. *A fine canvas and a scaled character.* Offsets, sway and rock count in
   art pixels whatever the scale, so on a 200-px canvas a Clawd at `scale: 4`
   moves a quarter of his own block at a time. On a 50-px canvas at scale 1
   the same hop is four big jumps. Aim for a canvas around 200 px wide and a
   scale of 2 to 4; use `fps: 25`.
2. *Glide, with the right ease.* Going up: `out`. Coming down: `in`. Settling
   or swinging: `inout`. Keep `hold` for things that truly snap (a blink, a
   change of drawing). A jump is: sink a little (`inout`), up (`out`), down
   (`in`), a 1–2 px overshoot, back; the `jump` move is the up and down.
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

Everything is imported from `"tenten"`: `scene`, `locate`, `pose`,
`TERMINAL`, `halftone`, `noise2`, `hash2`, `twinkle`, `orbit`, `smoothstep`,
`clamp`, and the types `Cast`, `Part`, `Key`, `Move`, `Emit`.

## Start

```
tenten new <folder>          a scene with Clawd in it, ready to change
tenten trace picture.png --grid x,y,cell --size cols,rows
```

`trace` reads pixel art off a picture when you have a reference to copy: say
where the first cell is and how big a cell is, and it prints the palette and
the drawing rows to paste into `cast.json`.

## Look, then fix

```
tenten look <folder>/scene.ts [--ref image.png] [--at s] [--focus part|x,y,w,h] [--from s --to s --n 8]
tenten export <folder>/scene.ts -o <folder>/out.gif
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
- `characters/props.json` — the prop library, above.
- `scenes/presentacion` — the five library characters walk on one by one,
  each with its own move, and jump together: `go`, `jump`, keyed `flip`,
  name tags as drawings, and a loop that closes on a cut.
- `scenes/mosca` — maru, an own character: one part, many drawings. The fly
  buzzes with `orbit` and arrives with four `go`; maru hops with a `jump`.
- `scenes/lago` — TERMINAL background: moon, pines cut out, glitter; a boat
  that rocks, a 17-drawing rowing stroke with `repeat`.
- `scenes/chispa` — light painting: the tone asks `locate` where the
  sparkler's tip has just been and makes the dots glow there. The stick is a
  `line` from the hand to an invisible tip that moves with a `swing`, so it
  never changes length; the sparks are an emitter on that tip.
- `scenes/pesca` — a rod and a fishing line as `line` parts; rings in the
  water where the float is; a splash is a burst from the float.
- `scenes/confeti` — a `jump` with `turn` keys makes a flip in the air; the
  confetti is two bursts, one from each hand.
- `scenes/canasta` — light paper, dark dots. A small story in keys: run,
  catch, run, catch, an apple bounces off his head. An invisible "rig" part
  carries him sideways while his own keys do the hops.
- `scenes/halfpipe` — square dots; a ride that leaves the pipe and spins in
  the air (a path with its own shape, so it is keys); dust from the board;
  the dots light up under the skater.

A human retouches `cast.json` in the Studio (`tenten studio
<folder>/scene.ts`): pixels, parts, keys, moves and emitters. They cannot
move a part to another parent in mid-loop either: hide one and show its twin. Keep drawings there so they can.

References for the house style are in `docs/refs/`.
