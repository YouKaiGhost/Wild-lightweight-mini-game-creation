# Q*bert, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/qbert-core.js`](../../docs/qbert-core.js), [`docs/qbert.js`](../../docs/qbert.js), and [`docs/qbert.html`](../../docs/qbert.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/qbert.html`](../../docs/qbert.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/qbert.html
  ```

- **Controls:** W / E hop up-left / up-right. A / D hop down-left / down-right. P pauses or resumes. R starts a new game. On touch, use the diamond pad.
- **Rules:** Flip all 28 tiles in each of three rounds. The player starts at the top of the pyramid and moves diagonally; invalid moves are ignored. A purple enemy descends one row at a time. Touching it costs a life and resets the two characters, but flipped tiles stay flipped. Three lives. Clear three rounds to finish the pyramid.
- **Scoring:** A new tile is worth 10 points. Clearing a round adds a 100 × round bonus. The best score is stored in `localStorage` under `wlmg-qbert-best`.
- **Not in v0.1:** Multiple enemy types, falling off the pyramid, discs, level editor, sound, and online leaderboards.
- **Assets and credits:** No assets from the original game. Inspired by Gottlieb's Q*bert; the pyramid, characters, and background here are drawn on a canvas.
- **What I learned:** The movement model is still a small row/column grid; the isometric view is only a projection. The win condition can be a set of per-tile flags instead of a score counter, which makes the level state readable at a glance.
- **Tuning:** Pyramid rows, rounds, lives, movement, enemy timing, tile scoring, collision, and round progress live in `docs/qbert-core.js`; drawing, keyboard and touch input, pause, best score, HUD, and overlays live in `docs/qbert.js`.
