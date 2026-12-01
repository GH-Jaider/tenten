# Agent evaluation

Measures the thing that matters most: can a fresh agent, with only
`docs/AGENT.md` and the code, make a piece that looks like the references?
An API change that does not raise the score does not go in.

## Run

1. For each file in `encargos/`, start a fresh agent with no other context.
   It works only inside `runs/<run>/<encargo>/` and may not touch `src/`.
   Budget, stated in its prompt: at most 4 `look` rounds, one image read per
   round, no extra verification passes. Tokens are part of the score.
   It ends by exporting `out.gif` and reporting what was hard or confusing.
2. Render every result the same way (`look`, no reference) into
   `runs/<run>/judge/`, mixed with the house scenes as calibration, under
   letters. The key stays out of that folder.
3. A fresh judge who knows nothing about how the pieces were made scores each
   one against the references in `docs/refs/`.

## Rubric (1–5 each)

- **Brief**: does it show what was asked?
- **Style**: does it belong with the references? (flat character, dots, palette)
- **Alive**: does it move well? Many small steps, nothing frozen, good timing.
- **Craft**: clean shapes, readable at a glance, no glitches.

Record scores and the agents' complaints in `runs/<run>/RESULTS.md`.
