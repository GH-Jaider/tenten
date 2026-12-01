# Run 2026-12-01-c — after two tracks, delay, z, flip, anchors, inherited scale

Same five briefs, fresh agents, 4-look budget. This time ONE blind judge
scored run B and run C together (13 sheets with the three house scenes; key
in `key.md`), so B and C are comparable without judge-to-judge noise.

| Brief | Run B | Run C | Better (judge) | C looks | C tokens | C cast |
|---|---|---|---|---|---|---|
| 01-pesca | 15 | 14 | B | 4 | 89k | json + 1 computed part |
| 02-planta | 15 | 17 | C | 2 | 68k | json + drops in code |
| 03-lluvia | 17 | 14 | B | 2 | 76k | all json |
| 04-confeti | 16 | 16 | C, by a hair | 2 | 70k | json + confetti in code |
| 05-manzanas | 15 | 17 | C | 2 | 73k | all json |
| **mean** | **15.6** | **15.6** | C 3 – B 2 | 2.4 | ~75k | 5/5 |
| house: lago / libros / chispa | | 18 / 18 / 18 | | | | |

## Reading

- **No measurable gain.** Same mean, head-to-head 3–2. Three runs now sit at
  15–16 against 18 for the house scenes. More API has stopped paying.
- What separates 15 from 18 in the judge's words is drawing and staging, not
  motion: proportions (Clawd oversized for the boat), props finer or thicker
  than the character, confetti crossing the face, a frozen character under
  the umbrella, a prop that does not touch the hand.
- Process held: 5/5 keep hand-drawn parts in `cast.json`; 0/5 exported unseen
  changes (3/5 did in run B).

## What the agents said (run C)

Most (3–4/5):
- Sway and key offsets on a `scale: 2` character moved in 2-px steps, so
  nobody gave Clawd an idle bob. **Fixed after the run:** sway and rock now
  count in art pixels at any scale.
- No way to attach a part to a moving anchor, or draw a line between two
  (rod tip → float). Still the 100-computed-frames hack.
- Anchors are per part, not per drawing (a spout moves when the can tilts).
- No rotation: a tilting can or rod is N hand drawings.
- A squashed body means re-keying every child by hand.
- Strip tiles small without `--focus`; tile times not printed (**fixed**);
  "biggest step" and "almost still" warnings fire on intended things
  (**reworded**).

Some (1–2/5): `locate` gives a box, not the shape; per-axis ease for arcs;
sway cannot be switched on and off in time; `z` not inherited (**documented**).
