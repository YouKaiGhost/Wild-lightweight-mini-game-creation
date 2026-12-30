# Gomoku, but five

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/gomoku-core.js`](../../docs/gomoku-core.js), [`docs/gomoku-ai.js`](../../docs/gomoku-ai.js), [`docs/gomoku.js`](../../docs/gomoku.js), and [`docs/gomoku.html`](../../docs/gomoku.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/gomoku.html`](../../docs/gomoku.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/gomoku.html
  ```

- **Controls:** You play black. Click or tap an intersection to place a stone. Arrow keys move the cursor; Enter or Space places a stone. U undoes your last turn, and R starts a new game.
- **Rules:** A 15 × 15 freestyle board. Black moves first. Five or more stones in a horizontal, vertical, or diagonal line win. There are no forbidden moves, opening rules, or overline restrictions.
- **AI:** White uses one-ply pattern scoring. It first looks for an immediate win, then for a point where black would win next, and blocks it. Otherwise it scores every nearby empty point by contiguous runs, open ends, five-cell windows, double threats, and the centre. Split shapes such as XX_XX count as threats. There is no opening book or deeper search.
- **Not in v0.1:** Renju forbidden moves, opening rules, depth-two search, difficulty levels, clocks, local two-player mode, and saved games.
- **Assets and credits:** None. The board, grid, star points, stones, markers, and win line are drawn on a canvas.
- **What I learned:** Winning is checked from the last stone, not by scanning the whole board: four directions and a contiguous run are enough. The AI is a ranking problem more than a search problem. Immediate wins and blocks are hard constraints; everything else is a score built from runs, open ends, and five-cell windows. That one-ply model is quick enough to answer instantly and still makes a casual opponent.
- **Tuning:** Board rules and five-in-a-row detection live in `docs/gomoku-core.js`; candidate scoring lives in `docs/gomoku-ai.js`; canvas drawing, input, undo, and UI state live in `docs/gomoku.js`.
