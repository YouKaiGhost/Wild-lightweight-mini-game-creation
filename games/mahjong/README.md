# Mahjong Solitaire, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/mahjong-core.js`](../../docs/mahjong-core.js), [`docs/mahjong.js`](../../docs/mahjong.js), and [`docs/mahjong.html`](../../docs/mahjong.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/mahjong.html`](../../docs/mahjong.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/mahjong.html
  ```

- **Controls:** Click or tap a free tile, then its matching free tile. Free tiles are bright; blocked tiles are dim. Undo restores the last pair. R starts a new game. The timer starts on the first tile selection.
- **Rules:** The board is a 56-tile, three-layer pyramid with 28 pairs. A tile is free when no tile sits directly above it and at least one horizontal side is open. Matching free pairs disappear; the goal is to clear the board. If no free matching pair remains, the board is stuck and the player can undo or start over.
- **Generation:** The board is built by starting from the full layout, repeatedly choosing two random free tiles, assigning them a type, and removing them from the working set. That recorded removal order is a guaranteed solution, so the puzzle is never dead on arrival.
- **Scoring:** There is no point score. The result is the time to clear the board; the fastest time is stored in `localStorage` under `wlmg-mahjong-best`.
- **Not in v0.1:** The full 144-tile layout, hints, shuffle, custom layouts, alternate tile sets, sound, and online scores.
- **Assets and credits:** No external assets. The tiles, faces, layered offsets, and shadows are plain DOM and CSS. Mahjong solitaire is a traditional tile-matching game; this is an original small implementation.
- **What I learned:** “Free” is a local check—nothing above, at least one side open—but it has to be recomputed for the whole board after every removal. Generating the board by a valid removal order is a cheap way to guarantee that the puzzle has at least one solution.
- **Tuning:** Layout positions, tile types, free-tile rules, generation, pair removal, and undo live in `docs/mahjong-core.js`; DOM tiles, free/blocked styling, selection, timer, best time, undo, HUD, and overlays live in `docs/mahjong.js`.
