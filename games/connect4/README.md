# Connect Four, but tiny

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/connect4-core.js`](../../docs/connect4-core.js), [`docs/connect4-ai.js`](../../docs/connect4-ai.js), [`docs/connect4.js`](../../docs/connect4.js), and [`docs/connect4.html`](../../docs/connect4.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/connect4.html`](../../docs/connect4.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/connect4.html
  ```

- **Controls:** You play red. Click or tap a cell to drop in its column. Arrow keys move focus; Enter or Space drops. U undoes your last turn (your move plus the engine reply); R starts a new game.
- **Rules:** A 7 × 6 board. Red moves first. A disc falls to the lowest empty row in its column. Four discs in a row — horizontal, vertical, or either diagonal — wins. A full board with no line is a draw.
- **AI:** Yellow uses depth-six alpha-beta with a four-cell window evaluation, center-column preference, and immediate win/block detection through search. There is no opening book and no difficulty menu. The board locks while the engine thinks.
- **Move history:** Undo is one full position snapshot, and a turn includes the human move and the engine reply. The panel does not show a move log in v0.1.
- **Not in v0.1:** Difficulty levels, local two-player mode, clocks, move logs, sound, and saved games.
- **Assets and credits:** None. Discs and the board are CSS.
- **What I learned:** A move is a column, not a square. Gravity means the lowest empty row is the only legal destination, so one `drop` function can serve the player, the AI, and the tests. The AI evaluation reuses every four-cell window instead of walking the whole board for every line; center-column scoring is a tiny bias that makes the engine play more naturally. Depth-six alpha-beta is under a few hundred milliseconds on the tested positions, which is short enough to keep the board locked and show a thinking state.
- **Tuning:** Board dimensions, drop/win detection, and legal columns live in `docs/connect4-core.js`; search depth, window weights, and center bias live in `docs/connect4-ai.js`; the UI and undo live in `docs/connect4.js`.
