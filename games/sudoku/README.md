# Sudoku, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/sudoku-core.js`](../../docs/sudoku-core.js), [`docs/sudoku.js`](../../docs/sudoku.js), and [`docs/sudoku.html`](../../docs/sudoku.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/sudoku.html`](../../docs/sudoku.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/sudoku.html
  ```

- **Controls:** Click or tap a cell, then use the number pad or 1–9. Arrow keys move the selection. Backspace, Delete, or 0 erases. N toggles notes, U undoes, and R loads a new puzzle.
- **Rules:** Fill every empty cell so each row, column, and 3 × 3 box contains 1–9 exactly once. Given cells are locked. Wrong entries are marked red and counted, but can be corrected. A completed grid is checked against the stored solution.
- **Difficulties:** Easy, Medium, and Hard each have three prebuilt puzzles with unique solutions. Changing difficulty starts a new puzzle. Best times are stored per difficulty in `localStorage` under `wlmg-sudoku-best`.
- **Notes and undo:** Notes are candidate marks shown as a 3 × 3 mini-grid inside a cell. Every value, note change, erase, and undo is snapshotted, so undo restores values, notes, mistakes, and solved state.
- **Not in v0.1:** Puzzle generator, hint system, auto-candidate mode, online leaderboards, and saved games.
- **Assets and credits:** None. The board, numbers, notes, and overlays are HTML and CSS.
- **What I learned:** Shipping each puzzle with its solution turns checking into a simple comparison. Pencil marks are best kept as a separate candidate-set grid; that makes them cheap to toggle, easy to snapshot, and safe to clear when a real number lands.
- **Tuning:** Puzzle data, values, notes, mistakes, undo, and solved detection live in `docs/sudoku-core.js`; board rendering, selection, timer, difficulty, best times, and overlays live in `docs/sudoku.js`.
