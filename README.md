# tenten

![The five characters of Tenten introduce themselves](docs/media/presentacion.gif)

Short looping pixel-art animations: a flat character over an optional
background of living dots. **An AI agent writes them; you retouch them by hand
in a Studio.**

Website, with every scene playing live in the browser:
**https://gh-jaider.github.io/tenten/**

- **A scene is two files.** The characters are data (`cast.json`: drawings,
  moves, keys in time). The background is code (`scene.ts`: how bright each
  dot is at each position and moment).
- **Made for an agent.** `tenten init` teaches Claude Code how to make a
  scene; `tenten look` gives it one picture to judge its own work, with
  warnings when an arm comes off a body or a prop changes length.
- **Finished by a person.** `tenten studio` opens the same file in the
  browser: drag, paint, move keys on a timeline, save.
- **Nothing to install around it.** The core has no dependencies and runs in
  Node and in the browser. A folder of scenes needs no `package.json`.

## Install

Needs Node 24 or newer.

```
npm install -g https://github.com/GH-Jaider/tenten/archive/main.tar.gz
```

That installs the current `main` from its source tarball; a step after the
install builds a plain JavaScript copy in `dist/`, because Node does not run
TypeScript under `node_modules`. (`npm install -g github:GH-Jaider/tenten`
looks shorter but npm 11 leaves a dangling link behind; use the address
above.) To work on Tenten itself, clone it instead: the TypeScript runs as it
is.

```
git clone https://github.com/GH-Jaider/tenten && cd tenten
npm install                 # only TypeScript, for type checks
npm link                    # puts `tenten` on your PATH, running this folder
npm test && npm run check
```

## Use it with an agent

In the folder where your animations will live:

```
tenten init
```

That writes `.claude/skills/tenten/SKILL.md`. From then on, ask Claude Code
for a scene in one line:

> maru fishing from a lily pad at night
>
> koten barks at a leaf that lands on its nose
>
> moku rains on a sprout until it blooms

The agent starts the scene, picks a character and props from the library,
draws what is missing, animates, checks itself with `tenten look` and hands
you a GIF. The whole guide it follows is [`docs/AGENT.md`](docs/AGENT.md).

## Commands

Run from the folder that holds your scenes. `tenten` alone lists the commands
by what they are for, `tenten help <command>` shows a command's options, and a
scene can be named by its folder (`tenten view scenes/lake`).

```
tenten init                             set up the agent skill in this folder
tenten new <folder> [--with koten]      start a scene with a character in it (maru by default)
tenten character <name>                 start a character of your own
tenten look <folder>/scene.ts           one PNG to judge it (see --ref, --at, --focus)
tenten view <folder>/scene.ts           play it in the browser, reloading on save
tenten studio <folder>/scene.ts         retouch its cast.json by hand (or a character.json)
tenten export <folder>/scene.ts -o x.gif    also .mp4 (needs ffmpeg) and .png
tenten trace picture.png --grid x,y,cell --size cols,rows
tenten sheet characters/maru.json       every drawing of a character in one PNG
```

## A scene

`scene.ts` declares the canvas and the loop, and optionally a background:

```ts
import { halftone, scene, twinkle, type Cast } from "tenten";
import cast from "./cast.json" with { type: "json" };

// how bright the dot at (x, y) is at time t, from 0 to 1
const tone = (x: number, y: number, t: number) => (y > 110 ? 0.3 + 0.2 * twinkle(x, y, t / 6, 2, 3) : 0);

export default scene({ width: 200, height: 150, loop: 6, fps: 25, tone, dots: halftone(4), cast: cast as unknown as Cast });
```

`cast.json` holds the characters. A part has drawings and motion:

```json
{
  "name": "fly", "at": [226, 20], "scale": 3,
  "frames": { "buzz": ["k.k", ".k."], "none": ["...", "..."] },
  "keys": [{ "t": 0, "frame": "none" }, { "t": 1.2, "frame": "buzz" }],
  "moves": [
    { "do": "orbit", "every": 0.24, "radius": [2, 1] },
    { "do": "go", "t": 1.2, "dur": 0.4, "to": [-75, 20], "ease": "out" }
  ]
}
```

What the model has:

| | |
|---|---|
| **parts** | drawings, `keys` in seconds (drawing, position, turn, mirror), a parent, named anchor points |
| **moves** | `jump`, `go`, `shake`, `swing`, `orbit`, plus `sway`, `rock`, `repeat`, `delay` |
| **lines** | join two moving points: a fishing line, a rope, a rigid wand |
| **emitters** | square particles: confetti, sparks, dust, rain, a splash |
| **dots** | the background grid is a style per scene (terminal characters, halftone, square), dark or paper |

Everything is a function of time, so a scene loops exactly and any frame can
be drawn on its own.

## Characters

Five characters ready to use in [`characters/`](characters), each a single
part with 17 to 34 drawings. They share pose names (`idle`, `feliz`,
`sorpresa`, `corre-a`…), so a scene written for one fits another.
[`props.json`](characters/props.json) is a small prop library (boat,
umbrella, apple, watering can…).

| | |
|---|---|
| **maru**, a lazy frog | ![maru](docs/media/maru.png) |
| **koten**, a proud, stubborn shiba pup | ![koten](docs/media/koten.png) |
| **tenbo**, a nosy llama | ![tenbo](docs/media/tenbo.png) |
| **piyo**, a nervous chick | ![piyo](docs/media/piyo.png) |
| **moku**, a shy cloud | ![moku](docs/media/moku.png) |

`tenten sheet characters/maru.json` draws a sheet like these.

To make your own: `tenten character gato` writes `characters/gato.json` with
the shared poses as placeholders. Ask the agent to draw it ("gato is a lazy
black cat who knocks things off tables") or draw it yourself with
`tenten studio characters/gato.json`, then `tenten new scenes/first --with
gato` puts it in a scene, breathing and blinking.

## The Studio

![The Studio](docs/media/studio.jpg)

`tenten studio <folder>/scene.ts` edits `cast.json`: parts on the left, the
stage in the middle (drag to place, paint straight onto it), drawings and
palette on the right, and a timeline of keys and moves below. It saves onto
the same file the agent wrote, so the two can take turns. Backgrounds are
code and are not edited there.

## A short film

![La luciérnaga](docs/media/luciernaga.gif)

[`scenes/luciernaga`](scenes/luciernaga) is six scenes in a row, 47 seconds,
one starring screen for each character. Each was exported with
`tenten export … --loops 1` and joined with ffmpeg; the website plays the
six live.

## The website

[`site/`](site) is the page; `npm run site` builds it into `_site/` together
with the core and the scenes it plays, turned into plain JavaScript. Nothing
on the page is a video: the browser runs the same renderer as the commands.
A push to `main` publishes it through
[`.github/workflows/pages.yml`](.github/workflows/pages.yml).

```
npm run site && npx serve _site     # or any static server
```

## Layout

```
src/core/     the model and the renderer; no dependencies, runs in Node and the browser
src/node/     PNG, the commands, the local server
src/studio/   the Studio page
scenes/       example scenes
characters/   maru, koten, tenbo, piyo, moku, props (and Clawd, for reference)
site/         the website
scripts/      the builds: dist/ for installs, _site/ for the website
eval/         briefs and results of the agent evaluation
docs/         the brief, the agent guide, the README's pictures
```

## Known limits

- Parts turn in quarter turns only; there is no fine rotation.
- A part cannot change its parent in the middle of a loop.
- Particles die by time, not by hitting something.
- The Studio does not edit backgrounds.

## License

[MIT](LICENSE).

## Credits

Tenten is an independent project, built with Claude Code. The style is a
tribute to the animations of Clawd, Anthropic's mascot; this project is not
affiliated with Anthropic.
