---
name: promo-polish
description: Review an actual encoded promo against a reference with timecoded picture, sound, mute and delivery QA.
---

# Promo Polish

Read the [shared workflow](../../workflow.md) for project resolution, preview limits and revision safety. Resolve `<plugin>` two directories above this skill folder's SKILL.md directory.

Preserve the baseline and identify both encodes by hash. Use matched alternatives in the workspace with withAudio enabled. If only a board exists, mark render QA pending. Record pass, fail or untested plus evidence for each check.

- Watch the entire encode at speed with sound, then muted. Check hook, claim clarity, reading time and payoff.
- Step through both sides of cuts. Inspect first movement, dropped or repeated frames, alignment, crops and end hold at target sizes.
- Probe codec, dimensions, fps, frame count, duration and audio streams. Inspect reported freezes and black intervals against intent.
- Measure encoded loudness and true peaks against the target. Compare decoded transients with the shared timeline. Check tails, clipping and downmix.
- Rank findings by audience impact and effort. Compare the corrected encode at identical timestamps, then repeat whole-cut checks.

## Example handoff

qa.md — 00:03.800 / f228, title fill. Expected pin at sample 182400. Actual pending decode. High impact if late, low effort to realign. Attach before/after evidence.
