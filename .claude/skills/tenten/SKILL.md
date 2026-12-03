---
name: tenten
description: Make or change a Tenten animation (a looping pixel-art scene with a flat character and an optional background of dots). Use when asked to create, animate, fix or export a scene in this repository.
---

# Tenten scenes

1. Read `docs/AGENT.md`. It is the whole guide: the cast, moves, particles,
   keys, staging, the background, and the commands. The types it names are
   the reference. In this repository `tenten` is `node src/node/cli.ts`.
2. Start with `node src/node/cli.ts new scenes/<name>` or copy the example
   closest to what is asked (`scenes/` has eight).
3. Keep drawings and timing in `cast.json`; put only the background and what
   must be computed in `scene.ts`.
4. Plan the whole scene, write it, then look:
   `node src/node/cli.ts look scenes/<name>/scene.ts --focus <part> --from a --to b`.
   Open the PNG and fix what you see. Three or four looks should be enough;
   do not export changes you have not looked at.
5. Finish with `node src/node/cli.ts export scenes/<name>/scene.ts -o out/<name>.gif`
   and tell the user the path. They judge the motion; you only saw stills.

A character of the user's own: `node src/node/cli.ts character <name>`
starts `characters/<name>.json`; "Making a character" in the guide says how
to draw it, and `new scenes/<x> --with <name>` puts it in a scene.

Do not commit or publish unless asked.
