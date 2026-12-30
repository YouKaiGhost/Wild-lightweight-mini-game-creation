# Tetris, but tiny

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/tetris-core.js`](../../docs/tetris-core.js), [`docs/tetris.js`](../../docs/tetris.js), and [`docs/tetris.html`](../../docs/tetris.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/tetris.html`](../../docs/tetris.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/tetris.html
  ```

- **Controls:** Left/Right arrows or `A`/`D` move; Up, `W`, or `X` rotates clockwise; `Z` counter-rotates; Down or `S` soft-drops; Space hard-drops. `P` pauses or resumes, and `R` starts a new game. Touch players get five buttons under the panel.
- **Rules:** A 10 × 18 board. Pieces fall from the top; fill a full row to clear it. A seven-bag randomizer deals each of the seven pieces once before reshuffling. The next piece is previewed. One, two, three, and four-line clears score 100, 300, 500, and 800 times the current level. Every ten lines raises the level and shortens the gravity interval.
- **Not in v0.1:** Hold piece, ghost piece, next queue, lock delay, T-spins, combos, back-to-back bonuses, sound, saved high scores, and difficulty settings.
- **Assets and credits:** None. The board and pieces are CSS and text.
- **What I learned:** Rotation is just a collision check. Rotating the matrix first and then trying a short list of offsets handles walls and floors without a special case for every shape. Clearing rows from the bottom is the same idea: filter full rows, then prepend empty rows. The seven-bag is only a shuffled array; drawing from the front makes repeats impossible until the bag runs out. A timer that is restarted after every lock is simple and keeps the speed tied to the current level.
- **Tuning:** Board size, shapes, bag, collision, row clearing, and line scores live in `docs/tetris-core.js`; gravity, level speed, timers, and input live in `docs/tetris.js`.
