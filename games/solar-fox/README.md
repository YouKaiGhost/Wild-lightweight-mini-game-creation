# Solar Fox, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/solar-fox-core.js`](../../docs/solar-fox-core.js), [`docs/solar-fox.js`](../../docs/solar-fox.js), and [`docs/solar-fox.html`](../../docs/solar-fox.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/solar-fox.html`](../../docs/solar-fox.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/solar-fox.html
  ```

- **Controls:** Move with Arrows or WASD. Your last direction is your aim. Hold Space to fire. R starts a new game. On touch, hold a direction to move or aim, and hold Fire.
- **Rules:** Clear three waves by collecting every star on the 9 × 6 grid. Foxes enter from the edges, cross the grid smoothly, wrap around, and fire aimed shots. Shoot a fox for points, or shoot its bullet to cancel it. A fox or fox shot costs one life; you respawn at the bottom-left with a short shield, and the stars stay collected. Later waves add foxes and speed.
- **Scoring:** A star is worth 10, a fox 120, and a canceled fox shot 5. Clearing a wave adds 200 times the wave number. Finishing all three adds 1,500 plus 300 per remaining life. The best final score is stored in `localStorage` under `wlmg-solar-fox-best`.
- **Not in v0.1:** More waves, fox patterns, a scrolling arena, bonus letters, synthesized speech, music, two-player mode, and online scores. All waves share the same grid; later waves add foxes and speed.
- **Assets and credits:** No external assets. The sky, star field, grid, ship, stars, foxes, shots, particles, and banners are drawn on a canvas. This is an original small interpretation of the grid-collection shooter.
- **What I learned:** The grid is the clock. Every star left on the board is another reason to cross an open lane, and the collection route keeps arguing with the dodging route. The other lesson is the mismatch between two kinds of motion: the player moves one cell at a time while the foxes move smoothly through the same space, so their paths are readable but never quite on your beat.
- **Tuning:** Grid size, movement and fire timers, fox speed and fire rate, lives, and scoring live in `docs/solar-fox-core.js`; canvas art, HUD, touch pad, log, effects, best score, and result card live in `docs/solar-fox.js`.
