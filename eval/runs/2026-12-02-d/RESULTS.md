# Run 2026-12-02-d — after `moves` (jump, go, shake, swing, orbit) and `emit` (particles)

Same five briefs, fresh agents, 4-look budget. One blind judge scored run C
and run D together with three house scenes (13 sheets; key in `key.md`).
This judge was more generous than the last one (run C got 15.6 then, 17.0
now), so only compare within this table.

| Brief | Run C | Run D | Better (judge) | D alive | D looks | D tokens | D used |
|---|---|---|---|---|---|---|---|
| 01-pesca | 18 | 14 | C | 4 | 3 | 96k | jump, shake, 1 emitter |
| 02-planta | 18 | 14 | C | 4 | 3 | 70k | jump, 2 emitters |
| 03-lluvia | 15 | 17 | D | 4 | 2 | 76k | shake, 8 emitters |
| 04-confeti | 18 | 19 | D, narrowly | 5 | 1 | 80k | 2 jumps, 5 emitters |
| 05-manzanas | 16 | 15 | C, narrowly | 4 | 2 | 89k | go+step, jump, shake, 1 emitter |
| **mean** | **17.0** | **15.8** | C 3 – D 2 | 4.2 (C: 3.8) | 2.2 | ~82k | 5/5 |
| house: lago / libros / chispa | | 20 / 19 / 17 | | | | | |

## Reading

- **The total did not go up.** D is lower on the mean and loses 3–2. With five
  pieces and one judge that is inside the noise, but it is certainly not a gain.
- **Motion did get better**: "alive" went from 3.8 to 4.2, no D character is
  frozen (C had two), and every agent reached for moves and emitters without
  being told to. Confetti and rain, the two particle briefs, are the two D wins.
- **What sank D is drawing**, again: a body drawn too wide with a long thin
  arm (planta), a boat that is a flat plank under an empty sky (pesca), a
  small character and a stage left empty for part of the loop (manzanas).
  The judge: "Drawing and staging separate them more than the amount of motion."
- So moves and emitters stay for what they do (less to type, nothing frozen,
  a 1722-line confetti cast became 178), but the score lever is elsewhere:
  ready props, untouched house proportions, and staging rules.

## What the agents said

- Particles: squares only (rain wants streaks, confetti strips); `spread`
  is the same both ways (rain along the top needs a line); they cannot die
  on hitting a part. **Fixed after the run:** `shape: [wide, tall]` and
  `spread: [across, down]`.
- `flip` could not be keyed, so a character walked off backwards. **Fixed:**
  keys take `flip`.
- A part cannot change parent mid-loop (an apple caught in a basket, a float
  hanging from a rod then sitting in the water): faked by hiding and swapping
  drawings. Not fixed.
- No rotation finer than quarter turns: a tilting can is three drawings.
- An arm keyed upward comes off the body; it wants reaching drawings with an
  anchor per drawing. The guide should say so.
- `go` with `step` bobs but legs are still hand keys.
- Undocumented: how long a jump with bounces lasts, `sway.phase` units, that
  `z` goes beside `line` (a misplaced one was ignored silently). **Fixed:**
  documented in the types, and a misplaced `z` is now an error.
- Line `length` slack droops too far when the ends are close.
- Two of five exported a last tweak without looking at it.
