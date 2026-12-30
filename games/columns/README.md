# Columns, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/columns-core.js`](../../docs/columns-core.js), [`docs/columns.js`](../../docs/columns.js), and [`docs/columns.html`](../../docs/columns.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/columns.html`](../../docs/columns.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/columns.html
  ```

- **Controls:** Left/Right or A/D move the triplet. Up, W, or X rotates it. Down or S soft-drops. Space or Enter hard-drops. R starts a new game. On touch, use ◀ ▶, ↻, ▼, and ⇓.
- **Rules:** An 8×14 board receives falling triplets of colored gems. A triplet starts vertical and can rotate to horizontal. Match three or more of the same gem horizontally, vertically, or diagonally. Matched gems disappear, gravity drops the rest, and a second match in the same drop is a chain. Every 10 cleared lines raises the level and the falling speed. The run ends when a new triplet cannot enter the board.
- **Scoring:** Matched gems, line bonuses, and chain multipliers add points. The best final score is stored in `localStorage` under `wlmg-columns-best`.
- **Not in v0.1:** Two-player versus, hold pieces, special gems, garbage rows, sound, and online scores.
- **Assets and credits:** No external assets. The board, gems, ghost drop, next preview, particles, and banners are drawn on a canvas. This is an original small interpretation of the falling-triplet puzzle.
- **What I learned:** A triplet is a tiny decision about shape and lane, and gravity makes every clear a possible second clear. The chain multiplier turns board cleanup into a setup problem.
- **Tuning:** Board size, color count, fall interval, soft-drop multiplier, line scoring, level threshold, and next-piece bag live in `docs/columns-core.js`; canvas art, HUD, touch controls, effects, best score, and overlays live in `docs/columns.js`.
