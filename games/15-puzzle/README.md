# 15-puzzle, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/15-puzzle-core.js`](../../docs/15-puzzle-core.js), [`docs/15-puzzle.js`](../../docs/15-puzzle.js), and [`docs/15-puzzle.html`](../../docs/15-puzzle.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/15-puzzle.html`](../../docs/15-puzzle.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/15-puzzle.html
  ```

- **Controls:** Click or tap a tile next to the empty space to slide it. Arrow keys or WASD move the empty space itself. R starts a new game.
- **Rules:** Put the numbers 1–15 in order from left to right, top to bottom, with the empty space in the bottom-right corner. Only tiles next to the gap can move.
- **Scoring:** Score is `2400 − moves × 6 − seconds × 4`, with a floor of 100. It is calculated when the board is solved. The best score is stored in `localStorage` under `wlmg-15-puzzle-best`.
- **Solvability:** The board is not shuffled by a random permutation. It starts solved and performs 240 legal random moves, which guarantees every deal is solvable. No inversion-count check is needed.
- **Not in v0.1:** 3×3 or 5×5 boards, image tiles, hints, and online leaderboards.
- **Assets and credits:** No assets from the original game. The tiles and gap are plain HTML and CSS. The 15-puzzle is a traditional sliding puzzle with many attributed inventors and no single owner.
- **What I learned:** A solvable shuffle is easier to guarantee by construction than by checking parity afterward. Also, treating the gap as the cursor gives clicks and arrow keys one shared legality rule.
- **Tuning:** Shuffle length, board size, scoring, and the timer live in `docs/15-puzzle-core.js`; tile rendering, keyboard/touch input, best score, HUD, and the win overlay live in `docs/15-puzzle.js`.
