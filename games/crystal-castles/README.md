# Crystal Castles, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/crystal-castles-core.js`](../../docs/crystal-castles-core.js), [`docs/crystal-castles.js`](../../docs/crystal-castles.js), and [`docs/crystal-castles.html`](../../docs/crystal-castles.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/crystal-castles.html`](../../docs/crystal-castles.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/crystal-castles.html
  ```

- **Controls:** Move diagonally with W/A/S/D (W up-left, D up-right, A down-left, S down-right) or Q/E/Z/C. Jump with Space or Enter. On touch, hold a diagonal arrow to move and tap Jump. R starts a new game.
- **Rules:** Each run clears three 8 × 8 isometric castle rooms with three lives, collecting ten gems per room. The four movement directions are grid steps projected onto screen diagonals: up-left (c−1), up-right (r−1), down-left (r+1), and down-right (c+1). Stepping onto a gem collects it on arrival for 100 times the room number and emits a pop; clearing every gem adds 300 times the room number and advances to the next room. Ghosts and slimes patrol fixed lanes; later rooms add rolling gear hazards. They move at a steady tiles-per-second pace and follow ping-pong routes along the tile grid. Touching a patroller or hazard costs a life, resets the bear and patrols to the room entrance, cancels any move or jump, and grants 1.6 seconds of invulnerability while keeping collected gems and score. Jumping hops one tile in the facing direction if the target tile is open: it takes 0.36 seconds, ignores all collisions during the hop, grants 0.28 seconds of safety after landing, and has a 0.16-second cooldown that prevents chained hops. Walking one tile takes 0.18 seconds. Finishing room three adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-crystal-castles-best`.
- **Not in v0.1:** The original arcade's elevator between floors, honey pot bonus, broom, extra lives, real-time enemy chase behavior, sound, and exact castle room layouts. This version uses three single-screen gem rooms with fixed patrol lanes and a forward hop.
- **Assets and credits:** No external assets. The rose-window castle backdrop, stone columns, torches, three color themes, raised wall blocks, checkerboard isometric tiles, faceted glowing gems, a small bear hero in a blue tunic, purple ghosts, green slimes, spiked rolling gears, particles, popups, and banners are drawn on a canvas. This is an original small interpretation of collecting every gem in an isometric castle while dodging patrolling enemies and hazards.
- **What I learned:** Isometric tiles make every move diagonal: the four movement keys map to screen diagonals rather than cardinal directions, so reading the diamond grid is the first skill, and sharing the same tile grid between rules and art keeps collisions readable. Jump is a forward hop, not a second move: it is slower than walking and only travels one tile in the facing direction, but it ignores every patroller for the whole hop and leaves a short grace window, making it a tool for slipping past a lane rather than a faster way to cross the room.
- **Tuning:** Canvas dimensions, tile geometry, player step/jump/grace timings, collision radius, gem and room scoring, lives, room wall/gem layouts, and patrol lanes/speeds live in `docs/crystal-castles-core.js`; canvas art, isometric tiles, bear/enemy/hazard drawing, HUD, controls, log, effects, best score, and result card live in `docs/crystal-castles.js`.
