# Nibbler, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/nibbler-core.js`](../../docs/nibbler-core.js), [`docs/nibbler.js`](../../docs/nibbler.js), and [`docs/nibbler.html`](../../docs/nibbler.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/nibbler.html`](../../docs/nibbler.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/nibbler.html
  ```

- **Controls:** Turn with the arrow keys or WASD; the snake moves automatically. On touch, tap a direction on the on-screen pad. R starts a new game.
- **Rules:** The snake moves one cell per step on a 20 by 13 grid with brick walls and pellets. Input buffers one turn direction; reversing directly is rejected. Eating a pellet removes it, adds 100 times the wave number, and grows the snake by one segment (the tail does not move that step); moving into an empty cell shifts the body and frees the old tail cell. Hitting a wall, the grid edge, or any occupied body cell (except the old tail on a non-growing move) costs a life, regenerates the pellets for the current wave, resets the snake to the start, and keeps score. Clearing every pellet adds 500 times the wave number and advances to a new wall layout with faster stepping; three waves finish the run.
- **Scoring:** Each pellet 100 times the wave number, clearing a wave 500 times the wave number, and finishing the third wave 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-nibbler-best`.
- **Not in v0.1:** The original arcade's enemy eyes, warp screens, bonus lives, sound, and exact maze layouts. All three waves reuse the same grid and sparse wall theme with different wall patterns, pellet positions, and stepping speeds.
- **Assets and credits:** No external assets. The dark garden background, board panel, checker cells, brick walls, glowing pellets, capsule snake with animated tongue and eyes, particles, and banners are drawn on a canvas. This is an original small interpretation of steering a growing snake around walls to collect every pellet.
- **What I learned:** Growth is the difficulty curve: each pellet makes the snake longer and turns open corridors into tighter ones, so routing order matters more than raw speed because the snake becomes its own maze. Turning early is the whole control: only one direction is buffered ahead of the next move, so planning one corner early avoids trapping yourself in a dead end.
- **Tuning:** Grid dimensions, start snake, wave speeds, wall layouts, pellet placement, scoring, and lives live in `docs/nibbler-core.js`; canvas art, wall/pellet/snake rendering, HUD, turn pad, log, effects, best score, and result card live in `docs/nibbler.js`.
