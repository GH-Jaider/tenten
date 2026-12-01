# Run 2026-12-01-a — baseline

First run. Five fresh agents, guide = `docs/AGENT.md`, budget capped mid-run at
4 `look` rounds. One blind judge scored the five pieces mixed with the three
house scenes (key in `key.md`). The judge saw stills and strips, never motion.

| Piece | Brief | Style | Alive | Craft | Sum | Look rounds | Tokens |
|---|---|---|---|---|---|---|---|
| 01-pesca | 3 | 3 | 3 | 3 | 12 | 4 | 95k |
| 02-planta | 5 | 4 | 4 | 4 | 17 | 3 | 76k |
| 03-lluvia | 4 | 3 | 4 | 3 | 14 | 3 | 80k |
| 04-confeti | 4 | 4 | 4 | 4 | 16 | 3 | 77k |
| 05-manzanas | 5 | 4 | 4 | 4 | 17 | 2 | 79k |
| **agents, mean** | | | | | **15.2 / 20** | | ~81k |
| house: lago | 5 | 5 | 4 | 4 | 18 | | |
| house: libros | 5 | 5 | 3 | 5 | 18 | | |
| house: chispa | 5 | 5 | 4 | 4 | 18 | | |

Judge's flaws: pesca — rod sprouts from the head, angular line, empty scene;
lluvia — rain reads as clumps of fat dots; confeti — sparse and uniform;
planta — can too big and far from the pot; manzanas — tree cropped, arm and
basket muddled. House: libros nearly frozen; lago's moon reads as a wedge;
chispa's body rigid.

## What the agents said (5 reports)

Everyone (5/5):
- **No timeline.** A story that happens once per loop cannot be written with
  cycle/sway/rock. All five wrote their own "one step per frame" helper.
- **So the cast left `cast.json`.** All five built the whole cast in code;
  none produced data a human could retouch. The data/code split did not hold
  for anything with a story.
- **`look` is too weak for motion.** Strip tiles too small; no way to aim the
  strip or the detail at a part, a region or a time; `--at` not in the guide;
  "never moves" is noise for a pot or planted legs.

Most (3–4/5):
- No `scale` for sprites; `characters/clawd.json` does not match the
  references (they are 2 px per block), so everyone redrew or doubled Clawd.
- No particles or path motion (drops, confetti, apple, fish).
- Tone → dot size is undocumented; they read `dots.ts` to find it.
- Cast and tone cannot see each other; shared positions and times are
  duplicated by hand.
- Fear of float error at step boundaries (`phase: 0.5/N` added defensively).
- Children follow the parent's nudge, not its drawing; frames of a part must
  share one size; no pivot or anchor point.

Some (2/5): no rotation; no way to hide a part; loop reset of changed state
(grown leaf, caught apple) has no guidance.
