# Dots and Boxes, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/dots-core.js`](../../docs/dots-core.js), [`docs/dots.js`](../../docs/dots.js), and [`docs/dots.html`](../../docs/dots.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/dots.html`](../../docs/dots.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/dots.html
  ```

- **Controls:** Click or tap an open line between two dots. R starts a new game.
- **Rules:** Take turns claiming one unclaimed edge. If your edge closes a box, you score that box and move again. Otherwise the turn passes. The game ends when all 16 boxes are claimed. Most boxes wins.
- **AI:** The AI first takes any box it can close. Otherwise it prefers a move that does not create a box with three sides for you, and falls back to the least dangerous move when every option gives something away.
- **Scoring:** Your score is the number of boxes you closed. The best score is stored in `localStorage` under `wlmg-dots-best`.
- **Not in v0.1:** Larger boards, difficulty levels, undo, move history, and online leaderboards.
- **Assets and credits:** No assets from the original game. Dots and Boxes is a traditional pencil-and-paper game with many attributions; the board, edges, and boxes here are drawn on a canvas.
- **What I learned:** Storing horizontal and vertical edges separately makes a box check four array lookups, and a claimed edge only touches two possible boxes. The AI is mostly one rule: never hand over a three-sided box unless you must.
- **Tuning:** Board size, AI danger weighting, and scoring live in `docs/dots-core.js`; canvas geometry, hover/click input, the AI delay, best score, HUD, and the end overlay live in `docs/dots.js`.
