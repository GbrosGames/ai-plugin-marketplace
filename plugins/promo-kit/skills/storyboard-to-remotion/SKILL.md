---
name: storyboard-to-remotion
description: Import an approved board into editable Remotion sequences and compare a candidate with manual edits before merging.
---

# Storyboard To Remotion

Read the [shared workflow](../../workflow.md) for project resolution, preview limits and revision safety. Resolve `<plugin>` two directories above this skill folder's SKILL.md directory.

Run `python <plugin>/review.py . --candidate approved.json src/r2 --previous src/r1` in the campaign with approved.json selected by promo.json. Omit --previous only on first import. A fresh directory receives sequence.json, Cut.tsx and changes.diff. Compare against both the previous generated baseline and working copy. Preserve hand edits and obtain approval before merging anything. Never regenerate over a live edit. Require matching board, timeline and lock modes and compare mediaHashes to the lock inputs before rendering. Keep review and delivery outputs separate.

Resolve the exact board and lock with production tools. Pass timeline.json directly, including items with startFrame, endFrame and sourceFps. Register Cut inside the campaign composition using the resolved total frames, dimensions and rational fps. Supply renderShot from a wrapper inside React. Map local frame through speed and source fps plus inFrame, respect exclusive out and crop, and render pinned motion modules or master layers. Mix the resolved audio separately. Verify boundaries, overlap stacking, leading silence and last frame in a test encode.

## Example handoff

src/r2/Cut.tsx — title starts at 120 for 180 frames, take at 300 for 96. Preserve custom overlays in the wrapper. Report candidate only until the renderer has run.
