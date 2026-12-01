# Run 2026-12-01-b — after keys, scale, locate, `look --focus`, new guide

Same five briefs, fresh agents, budget of 4 `look` runs stated in the prompt.
Same judge procedure (key in `key.md`).

| Piece | Brief | Style | Alive | Craft | Sum | Run A | Looks | Tokens | Cast |
|---|---|---|---|---|---|---|---|---|---|
| 01-pesca | 4 | 3 | 4 | 3 | 14 | 12 | 3 | 89k | json + 1 computed part |
| 02-planta | 5 | 4 | 4 | 3 | 16 | 17 | 2 | 65k | json + drops in code |
| 03-lluvia | 5 | 4 | 4 | 4 | 17 | 14 | 2 | 70k | json + drops in code |
| 04-confeti | 4 | 4 | 3 | 3 | 14 | 16 | 1 | 62k | json + confetti in code |
| 05-manzanas | 4 | 4 | 4 | 3 | 15 | 17 | 2 | 68k | all json |
| **agents, mean** | | | | | **15.2** | **15.2** | 2.0 (A: 3.0) | ~71k (A: ~81k) | 5/5 use cast.json (A: 0/5) |
| house: lago | 4 | 4 | 5 | 3 | 16 | 18 | | | |
| house: libros | 5 | 5 | 3 | 5 | 18 | 18 | | | |
| house: chispa | 5 | 5 | 4 | 4 | 18 | 18 | | | |

## Reading

- **The score did not move** (15.2 → 15.2). The same lago scene went 18 → 16
  between judges, so one judge on five pieces cannot see differences under ~2
  points. The agents also looked less (2.0 vs 3.0 looks).
- **What did move:** every agent kept hand-drawn parts in `cast.json` (0/5 →
  5/5), nobody wrote a per-frame helper for the story, and cost fell ~12%.

Judge's flaws: pesca — character oversized, rod and line finer than the
character; confeti — pieces cross the face and share Clawd's orange; manzanas
— tree reads as a cloud on a pole; lluvia — Clawd does not visibly hold the
umbrella; planta — the can is a murky shape. House: lago too dense and noisy,
pines barely legible; libros and chispa nearly static.

## What the agents said

Most (3–5/5):
- Key carry-over wraps around the loop (first key inherits from the last):
  true, but only discoverable in `solve()`. Say it in the guide.
- `locate` gives only the top-left corner: no size, no frame, no named anchor
  ("spout", "hand"), so offsets are magic numbers again.
- No `phase`/`delay` for a part: staggered repeats (rain, confetti) need key
  times wrapped and re-sorted by hand.
- `ease: "hold"` on the arriving key is easy to get backwards; frame changes
  and position share one track, so a frame-only key stalls a glide.
- Parent-before-child plus draw-order-only layering: a held thing cannot be
  drawn behind its holder.
- Strip tiles still tiny when any part spans the canvas; no way to exclude
  parts or ask for fewer, bigger tiles.

Some (2/5): no rotation; no mirror; key times should snap to the frame grid
and nothing warns; `characters/clawd.json` does not match the references;
root `scale` should carry to children; dots cannot be made fainter than the
smallest size.
