# SameGame, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/samegame-core.js`](../../docs/samegame-core.js), [`docs/samegame.js`](../../docs/samegame.js), and [`docs/samegame.html`](../../docs/samegame.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/samegame.html`](../../docs/samegame.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/samegame.html
  ```

- **Controls:** Click or tap a connected group of two or more matching tiles to remove it. R starts a new game. Filling a tile with a keyboard focus highlights its group, and Enter removes it. Empty cells are disabled.
- **Rules:** The board starts as a 10×8 grid of five colors. A group is any set of same-color tiles connected up, down, left, or right. Removing a group lets the tiles above fall down, then moves non-empty columns left. The game ends when no group of two or more remains, or when the board is empty.
- **Scoring:** A group of size `n` is worth `n × (n - 1)` points, so two tiles score 2 and ten tiles score 90. Clearing the whole board adds 1000 points. The best score is stored in `localStorage` under `wlmg-samegame-best`.
- **Not in v0.1:** Undo, hints, custom board sizes, a reshuffle, color-blind patterns, sound, and online scores.
- **Assets and credits:** No external assets. SameGame is a classic color-clearing puzzle; the tiles, colors, and board here are plain DOM and CSS.
- **What I learned:** A turn is three separate operations—flood-fill the group, apply gravity inside each column, then collapse empty columns left. Keeping those steps separate makes the board easy to reason about after every click.
- **Tuning:** Board size, color count, generation checks, group scoring, the clear bonus, gravity, and column collapse live in `docs/samegame-core.js`; tile DOM, hover groups, status, notices, best score, and overlays live in `docs/samegame.js`.
