# Feedback and fixes

**English** · [中文](FEEDBACK.zh-CN.md)

Playtest notes for this workshop. Each entry records what was reported, what caused it, what changed, and how the fix was checked.

## 2026-12-31 · Mobile typography drifted and tables clipped

**Status:** Fixed

**Reported:** On phone-width screens, alignment and spacing were inconsistent across pages, the home-page recreation log was clipped horizontally, long stat labels such as “Balloons” and “Multiplier” were cut off, and the wide Markdown tables could only be read by scrolling sideways.

**Reproduced:** At narrow widths, `#log .log-table` stayed a three-column table instead of stacking, stat cards squeezed their labels inside the score row, and the seven wide tables in `CLASSIC-GAMES.md` plus the 200-row table and giant link line in `README.md` stayed in desktop form.

**Cause:** There was no shared typography layer: hints, notes, captions, journey cards, legends, and stat boxes each carried their own alignment and spacing. Narrow screens had no card layout for the recreation log or the stat grids. Markdown tables do not reflow on their own, and the README link list was one long paragraph.

**Fix:** In `docs/styles-typography.css` (loaded by all 201 pages) and the Markdown docs:

- Added a shared final-pass stylesheet that left-aligns editorial copy and help text (hints, notes, tips, captions, result and journey cards, best-score lines, next links) while buttons and modal overlays stay centered; unified journey-card type sizes, line-height, and padding; improved Chinese/Latin heading wrapping and legend labels; made mobile CTA buttons full width.
- At ≤720 px, turned the home-page recreation log into stacked cards with the table header visually hidden; the desktop table is unchanged.
- At ≤520 px, set stat rows to two columns (three columns on three-stat pages) with wrapping labels and values so nothing clips.
- Converted all seven wide tables in `CLASSIC-GAMES.md` to bullet lists; replaced the README's 200-row table and single-line link wall with quick links and collapsible `<details>` lists; unified the language switchers in `assets/README*.md` and `FEEDBACK*.md`; added English/中文 switchers to all 398 game READMEs. Audited all 409 Markdown files for trailing whitespace, line endings, fence balance, and heading spacing: 0 issues.

**Verified:** 201 pages × 8 widths (320, 390, 480, 720, 801, 980, 1,280, 1,440 px) = 1,608 checks, 0 failures or overflow. A 320 px text-overflow audit across all 201 pages found 0 clipped text. Online smoke with `?cb=typo352cb` passed. Preserved counts: 200 cards, 200 log rows, 201 HTML pages, 180 built shortlist links, 5 quick picks; 0 broken relative Markdown links; 14,714 i18n keys intact; 38 core Node tests passed.

**Lesson:** Keep editorial typography and card rhythm in one shared final-pass layer instead of per-page rules. Treat narrow widths as their own layout with explicit breakpoints (720 px for log cards, 520 px for stat grids) rather than shrinking desktop tables. Wide Markdown tables need a mobile form of their own (bullet lists or collapsible details) because Markdown cannot reflow them.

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
