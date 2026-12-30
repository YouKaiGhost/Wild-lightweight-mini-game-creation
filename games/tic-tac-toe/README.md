# Tic-tac-toe, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/tic-tac-toe-core.js`](../../docs/tic-tac-toe-core.js), [`docs/tic-tac-toe.js`](../../docs/tic-tac-toe.js), and [`docs/tic-tac-toe.html`](../../docs/tic-tac-toe.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/tic-tac-toe.html`](../../docs/tic-tac-toe.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/tic-tac-toe.html
  ```

- **Controls:** Click or tap an empty square to place X. O replies automatically. The overlay's Next round starts another board, the panel's New round does the same, and R starts a new round. Reset record clears the stored win/draw/loss counts.
- **Rules:** You are X and move first. The AI is O. Three marks in a row, column, or diagonal win. A full board with no line is a draw.
- **AI:** O uses memoized minimax and searches the entire game tree, so it never loses. If you also play perfectly, the result is a draw; a win only happens after a human mistake.
- **Scoring:** There is no point score. The panel tracks wins, draws, and losses for you as X against the AI. The record is stored in `localStorage` under `wlmg-tictactoe-record`.
- **Not in v0.1:** Difficulty levels, a two-player mode, larger boards, hints, undo, and online play.
- **Assets and credits:** No assets from any commercial version. Tic-tac-toe is a traditional paper game; the board, marks, and overlay are plain DOM and CSS.
- **What I learned:** A minimax memo key has to encode the board without collapsing empty cells together—otherwise two different positions can share an entry. The other lesson is that a perfect player is not trying to win, only to avoid losing, so the best human result is a draw.
- **Tuning:** The board size, winning lines, move order, minimax, and turn flow live in `docs/tic-tac-toe-core.js`; the DOM board, AI delay, record, status, and overlays live in `docs/tic-tac-toe.js`.
