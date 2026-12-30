# Rally-X, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/rally-x-core.js`](../../docs/rally-x-core.js), [`docs/rally-x.js`](../../docs/rally-x.js), and [`docs/rally-x.html`](../../docs/rally-x.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/rally-x.html`](../../docs/rally-x.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/rally-x.html
  ```

- **Controls:** Move with Arrows or WASD. There is no fire button; the whole game is driving. R starts a new game. On touch, hold a direction to drive.
- **Rules:** Collect all 18 flags to clear a sector. Fuel drains constantly; red cans refill it. Rival cars chase you through the maze and cost a life on contact. The radar strip shows flags, cans, rivals, and you. Three sectors with more and faster rivals. Three lives.
- **Scoring:** A flag is worth 100, a fuel can 50, and clearing a sector 500 times the sector number. Finishing all three adds 1,500 plus 300 per remaining life. The best final score is stored in `localStorage` under `wlmg-rally-x-best`.
- **Not in v0.1:** Smoke screens, rocks, the original rival AI, the bonus stage, music, two-player mode, and online scores. All sectors reuse the same maze; later sectors add rivals and speed.
- **Assets and credits:** No external assets. The maze, flags, fuel cans, cars, radar strip, particles, and banners are drawn on a canvas. This is an original small interpretation of the flag-collecting maze chase.
- **What I learned:** The gauge is the maze. Fuel turns every route into a budget, so the flag you skip might be the one that strands you two corners from a can. The other lesson is that chase cars pressure the next move while fuel pressures the whole trip: one is a reflex problem, the other is a planning problem.
- **Tuning:** Maze layout, flag and can positions, fuel drain, movement and rival timers, lives, and scoring live in `docs/rally-x-core.js`; canvas art, radar, HUD, touch pad, log, effects, best score, and result card live in `docs/rally-x.js`.
