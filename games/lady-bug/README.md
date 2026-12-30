# Lady Bug, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/lady-bug-core.js`](../../docs/lady-bug-core.js), [`docs/lady-bug.js`](../../docs/lady-bug.js), and [`docs/lady-bug.html`](../../docs/lady-bug.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/lady-bug.html`](../../docs/lady-bug.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/lady-bug.html
  ```

- **Controls:** Move with Arrows or WASD. R starts a new game. On touch, hold a direction to move.
- **Rules:** Collect every flower to clear a round. Three gates in the central corridors rotate open and closed on a four-second cycle, so routes change with the clock. Bugs chase you through the maze and cost a life on contact; you respawn at the start with a short shield, and collected flowers stay collected. Three rounds with more bugs each round. Three lives.
- **Scoring:** A flower is worth 10. Clearing a round adds 200 times the round number. Finishing all three adds 1,500 plus 300 per remaining life. The best final score is stored in `localStorage` under `wlmg-lady-bug-best`.
- **Not in v0.1:** Bonus letters, the original enemy types, a level editor, synthesized speech, music, two-player mode, and online scores. All three rounds use the same maze; later rounds add bugs and speed.
- **Assets and credits:** No external assets. The hedges, gates, flowers, ladybug, bugs, particles, and banners are drawn on a canvas. This is an original small interpretation of the rotating-gate maze chase.
- **What I learned:** A gate is a rhythm. Rotating doors turn shortcuts into timing decisions, so the maze is not just where you can go but when you can go there. The other lesson is that every flower is a route: a neat sweep is efficient until a bug cuts the line, and the path is always a negotiation between the flowers left and the bugs behind.
- **Tuning:** Maze layout, gate positions and cycle, move timing, bug speed, lives, and scoring live in `docs/lady-bug-core.js`; canvas art, HUD, touch pad, log, effects, best score, and result card live in `docs/lady-bug.js`.
