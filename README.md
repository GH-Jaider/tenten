# Tenten

Short looping animations in the style of Clawd: a flat pixel-art character,
optionally over a background of living dots. An AI agent writes them; a human
retouches them by hand in a Studio.

Needs Node 24 or newer. Nothing to build.

```
npm install                 # only TypeScript, for type checks
npm test                    # 12 tests of the core
npm run check               # types
```

## Commands

All from the project root. `npm link` once lets you type `tenten` instead of
`node src/node/cli.ts`.

```
tenten new <folder>                     start a scene with Clawd in it
tenten look <folder>/scene.ts           one PNG to judge it (see --ref, --at, --focus)
tenten view <folder>/scene.ts           play it in the browser, reloading on save
tenten studio <folder>/scene.ts         retouch its cast.json by hand
tenten export <folder>/scene.ts -o x.gif    also .mp4 (needs ffmpeg) and .png
tenten trace picture.png --grid x,y,cell --size cols,rows
```

## A scene

A folder with two files:

- `cast.json` — the characters: parts, their drawings, their keys in time.
  Data. The Studio edits this file.
- `scene.ts` — the canvas, the loop, and the optional background: a function
  from position and time to how bright the dots are. Code.

`docs/AGENT.md` is the whole guide, written for the agent that makes scenes.
`scenes/` has eight examples and `characters/` four characters to start from.

## Layout

```
src/core/     the model and the renderer; no dependencies, runs in Node and the browser
src/node/     PNG, the commands, the local server
src/studio/   the Studio page
scenes/       example scenes
characters/   Clawd, maru, koten, tenbo
eval/         briefs and results of the agent evaluation
docs/         the brief, the agent guide, the reference images
```
