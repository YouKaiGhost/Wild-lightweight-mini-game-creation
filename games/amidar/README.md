# Amidar, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/amidar-core.js`](../../docs/amidar-core.js), [`docs/amidar.js`](../../docs/amidar.js), and [`docs/amidar.html`](../../docs/amidar.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/amidar.html`](../../docs/amidar.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/amidar.html
  ```

- **Controls:** Move along grid lines with the arrow keys or WASD; hold a direction to continue through nodes. On touch, hold the direction pad. Press Space, Enter, J, or X (or tap Jump) to jump. R starts a new game.
- **Rules:** Each grid has 20 nodes and 31 edges. Walking an edge paints it for 10 points. Painting all four sides of a square captures it for 250 times the grid number and freezes every enemy for 2.2 seconds. Enemies travel the same edges: patrollers wander without immediately reversing, while a chaser picks the neighbor closest to the roller's current or destination node. Jumping makes the roller briefly invulnerable; leaping close over an enemy awards 100 points once per enemy per jump. Touching an enemy while grounded costs a life, resets the roller and enemies to their starts, keeps painted lines, and grants a short invulnerability window. Paint all 31 lines to clear the grid. Three grids get faster enemies and an extra patroller on the third grid.
- **Scoring:** New edge 10, captured square 250 × grid number, leap over an enemy 100, grid clear 500 × grid number, finishing the third grid 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-amidar-best`.
- **Not in v0.1:** The original arcade's exact board layouts, bonus items, enemy-freeze bonus scoring, simultaneous two-player alternating turns, sound, and speed-up rules. All three grids reuse the same 5 × 4 node grid with faster enemies and one extra patroller.
- **Assets and credits:** No external assets. The grid, painted lines, captured squares, paint-roller character, patroller and chaser enemies, frozen enemies, particles, and banners are drawn on a canvas. This is an original small interpretation of painting every path on a grid while dodging enemies and jumping over them.
- **What I learned:** Painting turns the graph into progress: a grid is just 20 nodes and 31 edges, but walking every edge without getting cornered is a route-planning problem, and closing a square rewards planning ahead while briefly buying space. Jumping is a timing answer, not a reset: enemies follow the same lines, so a short hop over a shared edge turns a dead end into a chance to keep painting.
- **Tuning:** Grid dimensions, stage enemy counts and speeds, player speed, jump time and height, freeze and invulnerability durations, scoring, and lives live in `docs/amidar-core.js`; canvas art, character rendering, HUD, touch controls, log, effects, best score, and result card live in `docs/amidar.js`.
