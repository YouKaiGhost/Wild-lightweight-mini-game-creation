# Tank, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/tank-core.js`](../../docs/tank-core.js), [`docs/tank.js`](../../docs/tank.js), and [`docs/tank.html`](../../docs/tank.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/tank.html`](../../docs/tank.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/tank.html
  ```

- **Controls:** Arrow keys or WASD move and aim. Space fires. R starts a new match. On touch, use the direction pad and the Fire button in the center.
- **Rules:** You and the AI each drive a tank on a 15×15 maze. A tank can have one shell in the air at a time, and a shell can bounce off walls twice before disappearing. First to 3 hits wins the match. Rounds reset positions after each hit; the score carries over.
- **AI:** The AI runs a breadth-first search from its cell to yours and takes the first step. When a clear row or column appears, it turns and fires; otherwise it may take a low-probability bank shot while it repositions.
- **Scoring:** The match score is first to 3. The persistent record tracks match wins and losses in `localStorage` under `wlmg-tank-record`; it is shown as `wins–losses`.
- **Not in v0.1:** Destructible walls, mines, power-ups, multiple maze layouts, a two-player mode, sound, and online play.
- **Assets and credits:** No assets from the original game. Tank is a classic maze-combat idea; the maze, tanks, shells, explosions, and controls here are drawn with canvas and CSS.
- **What I learned:** A shell is a small state machine with a position, velocity, and bounce budget; reflecting it is a sign flip, not a separate animation. The AI is readable because its whole plan is one BFS step plus a line-of-sight check.
- **Tuning:** Maze, spawn points, move and fire delays, shell speed, bounce limit, AI think rate, and win score live in `docs/tank-core.js`; canvas art, D-pad, keyboard input, explosions, record, HUD, and overlays live in `docs/tank.js`.
