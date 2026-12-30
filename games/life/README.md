# Game of Life, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/life-core.js`](../../docs/life-core.js), [`docs/life.js`](../../docs/life.js), and [`docs/life.html`](../../docs/life.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/life.html`](../../docs/life.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/life.html
  ```

- **Controls:** Click or drag on the grid to draw cells; drawing pauses the simulation. Space plays or pauses. S advances one generation, C clears the board, and R creates a random soup. With the canvas focused, the arrow keys move a cursor and Enter toggles the cell under it. Slow, Normal, and Fast change the speed.
- **Rules:** A 30×20 bounded Conway's Game of Life grid using B3/S23. A dead cell is born with exactly three live neighbors. A live cell survives with two or three live neighbors; every other live cell dies. Cells outside the grid are treated as dead.
- **No score:** This is a toy. The page tracks the generation and population, but there is no win or loss state.
- **Not in v0.1:** Wrap-around edges, a pattern library, save/load, zooming, and alternate color themes.
- **Assets and credits:** No external assets. The grid and cells are drawn on a canvas. Conway's Game of Life is a well-known cellular automaton; this is an original small implementation.
- **What I learned:** The entire simulation is one local neighbor check repeated over the grid. Because the rules do not need a win state, the interface can be a small set of drawing, run, pause, and step controls.
- **Tuning:** Grid size, density, B3/S23 rules, ages, and generation counting live in `docs/life-core.js`; canvas drawing, pointer painting, keyboard cursor, speed, HUD, and the run loop live in `docs/life.js`.
