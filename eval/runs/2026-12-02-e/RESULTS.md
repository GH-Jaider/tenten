# Run 2026-12-02-e — after the prop library, the staging rules, and installing outside the repo

Same five briefs, fresh agents, 4-look budget. New this time: each agent
worked in an empty folder with Tenten installed from a tarball and only the
skill written by `tenten init`; the guide had the Staging section and
`characters/props.json`; particles had `shape` and box `spread`; keys had
`flip`. One blind judge scored run C and run E with three house scenes
(13 sheets; key in `key.md`).

| Brief | Run C | Run E | Better (judge) | E alive | E looks | E tokens | E used |
|---|---|---|---|---|---|---|---|
| 01-pesca | 16 | 18 | E | 5 | 4 | 92k | shake, 2 emitters, props: boat, float |
| 02-planta | 16 | 17 | E | 4 | 2 | 62k | jump, shake, 1 emitter, props: pot, sprout |
| 03-lluvia | 13 | 16 | E | 3 | 3 | 74k | shake, 6 emitters, props: umbrella (redrawn wider) |
| 04-confeti | 17 | 16 | C, narrowly | 4 | 3 | 72k | 3 jumps, 4 emitters |
| 05-manzanas | 17 | 18 | E, narrowly | 5 | 3 | 76k | go+step, jump, shake, 1 emitter, props: basket, apple |
| **mean** | **15.8** | **17.0** | E 4 – C 1 | 4.2 (C: 3.4) | 3.0 | ~75k | 5/5 |
| house: lago / libros / chispa | | 18 / 18 / 17 | | | | | |

## Reading

- **First run that beats the one before it**: +1.2 on the mean and 4–1 head
  to head, against the same run C, by a judge who saw both mixed. The gap to
  the house scenes went from about 2.5 points to 0.7.
- Run D (moves and particles alone) did not do it; run E (the same plus
  props and staging rules) did. That fits what every judge has said: drawing
  and staging decide the score. Five pieces and one judge is still a small
  sample: the direction is clear, the size of the gain is not.
- No E character is frozen, every prop is held, no stage is empty. The
  judge's complaints are now about taste: a rod too long, blue streak rain
  that leaves the dot language, few confetti, a basket carried low.
- Installing outside the repository worked for 5/5: `new`, `look`, `export`
  and the `"tenten"` import, with no setup in the scene folder.
- `look` crashed on one E scene when rendering the judge's sheet (a wide cast
  on a wide canvas with no background). **Fixed:** the strip wraps.

## What the agents said

- Line `length` slack droops in a deep U when the ends are close (said in
  run D too). **Fixed after the run:** slack is capped by how far apart the
  ends are.
- `life` rejected a range though the guide said numbers can be ranges.
  **Fixed.**
- Not stated: whether `flip` mirrors anchors (it does), how `shape` combines
  with `size`, where a child lands when its parent is an anchor, `wobble`
  and `step` units. **Fixed** in the guide and the types.
- Particles die by `life`, not on hitting the ground. Documented, not changed.
- The prop umbrella (20 wide) cannot cover Clawd held from a side arm; the
  watering can faces one way and has no pouring drawing.
- `scenes/confeti` is nearly brief 04, so it invites copying.
- Strip tiles are too small to judge fast actions unless `--n 4`.
- `sag`/`length` of a line cannot be keyed; a part cannot change parent.
