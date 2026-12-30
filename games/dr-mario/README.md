# Dr. Mario, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/dr-mario-core.js`](../../docs/dr-mario-core.js), [`docs/dr-mario.js`](../../docs/dr-mario.js), and [`docs/dr-mario.html`](../../docs/dr-mario.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/dr-mario.html`](../../docs/dr-mario.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/dr-mario.html
  ```

- **Controls:** Left / right arrows or A / D move the capsule. Up, W, X, or Z rotates it. Down or S soft-drops. Space hard-drops. R starts a new game. On touch, use the capsule buttons; left, right, and down repeat while held.
- **Rules:** Drop two-color capsules into an 8×16 bottle. Four or more connected cells of the same color clear in a row or column. Viruses are colored cells and count toward those matches. Clear all 12 viruses to win. If a new capsule cannot spawn at the top, the bottle overflows and the game ends.
- **Chains:** After a clear, every column compacts downward and the match scan runs again. Each cascade increases the multiplier: viruses are worth 100 and normal blocks 10, times the chain number.
- **Scoring:** Each clear adds `(viruses × 100 + blocks × 10) × chain`. Clearing the bottle adds 500. The best score is stored in `localStorage` under `wlmg-dr-mario-best`.
- **Not in v0.1:** Multiple levels, speed settings, extra capsule colors, two-player mode, sound, and online leaderboards.
- **Assets and credits:** No assets from the original game. Inspired by Nintendo's Dr. Mario; the bottle, capsules, viruses, and bubbles here are drawn on a canvas.
- **What I learned:** The capsule is a two-cell object with just a few legal states, so movement and rotation stay small. Cascades are nearly free once gravity is a separate compaction step: clear, compact, scan again.
- **Tuning:** Board size, virus count, gravity speed, colors, match length, chain scoring, and win bonus live in `docs/dr-mario-core.js`; canvas art, keyboard/touch input, next preview, best score, HUD, and overlays live in `docs/dr-mario.js`.
