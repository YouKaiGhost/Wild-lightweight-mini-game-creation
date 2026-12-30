# Battleship, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/battleship-core.js`](../../docs/battleship-core.js), [`docs/battleship.js`](../../docs/battleship.js), and [`docs/battleship.html`](../../docs/battleship.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/battleship.html`](../../docs/battleship.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/battleship.html
  ```

- **Controls:** Placement: click your grid to place the selected ship, use Rotate to change direction, or Random fleet to fill the rest. Start battle when the fleet is ready. Battle: click Enemy waters to fire. R starts a new game. On touch, tap cells and buttons.
- **Rules:** Each side has four ships on an 8×8 grid: Carrier (4), Battleship (3), Cruiser (3), Destroyer (2). Ships cannot overlap or leave the grid. Turns alternate. A hit is red, a miss is a dot. Sink every enemy ship before the AI sinks yours.
- **AI:** Without a lead the AI picks a random unknown cell. After a hit it queues the four orthogonal neighbors, and it drops a ship's queued cells once that ship sinks.
- **Scoring:** A win scores 100 plus 10 per surviving player ship cell, and each hit is 10. A loss scores 10 per hit. The best score is stored in `localStorage` under `wlmg-battleship-best`.
- **Not in v0.1:** Manual drag placement of already-placed ships, salvo rules, aircraft, sonar, difficulty levels, sound, and online play.
- **Assets and credits:** No assets from the original game. Battleship is a traditional pencil-and-paper game with many commercial versions; the grids, ships, hits, and misses here are plain HTML and CSS.
- **What I learned:** Placement is just a bounds-and-occupancy check on the same grid used for firing. The AI is readable because it has only two modes: random search and a four-neighbor target queue.
- **Tuning:** Board size, fleet sizes, placement checks, turn flow, AI targeting, and scoring live in `docs/battleship-core.js`; DOM grids, placement preview, buttons, best score, notices, and overlays live in `docs/battleship.js`.
