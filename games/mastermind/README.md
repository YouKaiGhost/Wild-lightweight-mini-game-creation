# Mastermind, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/mastermind-core.js`](../../docs/mastermind-core.js), [`docs/mastermind.js`](../../docs/mastermind.js), and [`docs/mastermind.html`](../../docs/mastermind.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/mastermind.html`](../../docs/mastermind.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/mastermind.html
  ```

- **Controls:** Click a color or press 1–6 to add a peg. Backspace or Delete removes the last peg. Enter submits when four pegs are filled. R starts a new code. On touch, tap colors and press Submit.
- **Rules:** Guess a hidden four-color code in ten tries. Each submitted guess gets exact feedback for correct color and position, and near feedback for a correct color in the wrong position. Duplicate colors are allowed. Break the code to win; after ten misses the code is revealed.
- **Scoring:** The best result is the fewest guesses needed for a win, stored in `localStorage` under `wlmg-mastermind-best`.
- **Not in v0.1:** Player-as-code-maker mode, an AI solver, timed modes, sound, online leaderboards, and difficulty settings.
- **Assets and credits:** None. The pegs, board, feedback dots, and palette are HTML and CSS.
- **What I learned:** Exact matches have to be removed before near matches are counted; otherwise a duplicate color can be counted twice. Immutable guess rows make the UI a render of history plus one active row, which is much simpler than mutating a board in place.
- **Tuning:** Code length, color count, guess limit, feedback scoring, and state transitions live in `docs/mastermind-core.js`; board rendering, palette input, best score, keyboard shortcuts, and overlays live in `docs/mastermind.js`.
