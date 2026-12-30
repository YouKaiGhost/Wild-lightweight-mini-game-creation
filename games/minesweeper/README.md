# Minesweeper, but tiny

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/minesweeper.js`](../../docs/minesweeper.js) and [`docs/minesweeper.html`](../../docs/minesweeper.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/minesweeper.html`](../../docs/minesweeper.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/minesweeper.html
  ```

- **Controls:** Left click or tap to reveal. Right click, `F`, or the Flag mode button marks a square. `R` starts a new game. Arrow keys move focus; Enter or Space reveals or flags depending on Flag mode.
- **Rules:** A 9 × 9 board with 10 mines. The first reveal is always safe: mines are placed afterwards, excluding a 3 × 3 area around the first click. Clear every safe square to win.
- **Not in v0.1:** Difficulty levels, custom boards, long-press flags, question marks, leaders, and saved times.
- **Assets and credits:** None. Cells and glyphs use CSS and Unicode.
- **What I learned:** A safe first click is a placement rule, not a hint. Flood fill is easier to reason about with an explicit stack, and a flag is a separate piece of state from a revealed square.
- **Tuning:** Board size and mine count are the two constants at the top of `docs/minesweeper.js`; the timer starts on the first reveal, never on a flag.
