# 2048, but tiny

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/2048-core.js`](../../docs/2048-core.js), [`docs/2048.js`](../../docs/2048.js), and [`docs/2048.html`](../../docs/2048.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/2048.html`](../../docs/2048.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/2048.html
  ```

- **Controls:** Arrow keys or `WASD` move the board. Swipe on touch screens. `U` undoes the last move; `R` starts a new game.
- **Rules:** A 4 × 4 board. Every move slides all tiles in one direction; equal tiles that meet merge once. A new 2 or 4 appears after a move that actually changes the board. Reach 2048 to win, then keep going if you want.
- **Scoring:** Each merge adds the new tile value to the score. The best score is stored in `localStorage` under `wlmg-2048-best`. Undo restores the previous board, score, and win state, but does not lower the historical best.
- **Not in v0.1:** Multiple undo steps, difficulty levels, board sizes, animations, sound, online leaderboards, and saved games.
- **Assets and credits:** None. Tiles use CSS and plain numbers.
- **What I learned:** The merge rule needs an explicit "already merged" pass. Compacting a line first and then merging left to right makes `[2, 2, 2, 2]` become `[4, 4]`, not `[8]`. Keeping the board pure makes the blocked-direction case easy: no movement means no spawn and no lost turn. Undo as one full snapshot is enough for a puzzle this size.
- **Tuning:** Board size and the 2048 target live in `docs/2048-core.js`; the spawn probabilities (`90%` 2, `10%` 4), undo depth, and best-score key live in `docs/2048.js` and the core.
