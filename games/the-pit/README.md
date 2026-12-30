# The Pit, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/the-pit-core.js`](../../docs/the-pit-core.js), [`docs/the-pit.js`](../../docs/the-pit.js), and [`docs/the-pit.html`](../../docs/the-pit.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/the-pit.html`](../../docs/the-pit.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/the-pit.html
  ```

- **Controls:** Move and dig with the arrow keys or WASD. Left, right, and down dig through dirt; up is blocked and the Up button is disabled on touch. R starts a new game. On touch, tap or hold the left, right, and down arrows.
- **Rules:** Each mine is an 11 × 9 grid of dirt. Start on the surface at the top center and dig left, right, or down; you can never climb back up. Sweep each row for buried treasure before dropping deeper. The bottom-center exit stays locked until every treasure in the mine is collected; stepping onto a locked exit costs a life and sends you back to the top. Loose boulders sit in the dirt and fall straight down when the cell below becomes open, or roll diagonally down when resting on a ledge with an open side and an open diagonal below. A falling or rolling boulder that reaches you costs a life and sends you back to the top with brief invulnerability. Boulders never enter the bottom row or the exit cell, so the bottom route stays traversable. Collected treasure stays collected. Clear three mines.
- **Scoring:** Each treasure is worth 100. Clearing a mine adds 500 times the mine number. Finishing the third adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-the-pit-best`.
- **Not in v0.1:** The original arcade's exact layouts, enemies, fire hazards, bonus items, music, and two-player alternation. All three mines reuse the same 11 × 9 dirt grid with more treasure, more boulders, and faster boulder gravity.
- **Assets and credits:** No external assets. The underground gallery, dirt, tunnels, treasure, boulders, exit door, miner, particles, and banners are drawn on a canvas. This is an original small interpretation of one-way digging, treasure collection, and loose-boulder hazards.
- **What I learned:** A one-way route turns digging into planning: because you cannot climb back up, every row is a checklist, and dropping too early can leave treasure above you forever. Loose boulders punish careless tunnels: buried boulders stay put, but digging beneath or beside them makes them fall or roll into the new tunnel, so the same digging that opens the route creates the hazard.
- **Tuning:** Mine dimensions, treasure and boulder counts and spots, gravity timing, step timing, lives, and scoring live in `docs/the-pit-core.js`; canvas art, dirt and tunnel rendering, HUD, touch controls, log, effects, best score, and result card live in `docs/the-pit.js`.
