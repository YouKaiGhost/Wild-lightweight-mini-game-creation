# Feedback and fixes

**English** · [中文](FEEDBACK.zh-CN.md)

Playtest notes for this workshop. Each entry records what was reported, what caused it, what changed, and how the fix was checked.

## 2026-11-30 · Chess board rows collapsed into rectangles

**Status:** Fixed

**Reported:** While playing Chess, the board drawing looked wrong. Any rank without pieces was squeezed into a short rectangle instead of staying square.

**Reproduced:** At 1280 px wide, the board measured 442 × 442 px. Columns were 55 px wide, but row heights were 76, 76, 34, 34, 34, 34, 76, and 76 px. The occupied back ranks were taller, and the empty middle ranks collapsed to roughly half height.

**Cause:** `.chess-board` declared eight columns and `aspect-ratio: 1`, but no row template. The eight rows were implicit, so each row was sized by its content. A square with a piece had a larger intrinsic height; an empty square had almost none. The 1:1 container was therefore divided into uneven horizontal bands.

**Fix:** In `docs/styles.css`:

- `.chess-board` now declares `grid-template-rows: repeat(8, minmax(0, 1fr));` alongside the eight columns, so the board always has eight equal row tracks.
- `.chess-square` now sets `min-height: 0`, so a button follows its track instead of imposing a content-based minimum.

No JavaScript, chess rules, AI, move log, or copy changed.

**Verified:** At 320, 390, 720, and 1280 px, all 64 cells measured the same width and height within subpixel rounding, and every row was one eighth of the board. Also checked empty and mixed positions, undo, the promotion overlay, both languages, `file://`, and every page at 320–1280 px. No horizontal overflow, console errors, or missing assets.

**Lesson:** `aspect-ratio` sets the outer box, not the internal tracks. When a grid's children are sparse, define both axes explicitly; otherwise implicit rows shrink to fit whatever is inside them.
