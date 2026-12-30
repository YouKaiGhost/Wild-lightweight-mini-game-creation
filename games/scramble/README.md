# Scramble, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/scramble-core.js`](../../docs/scramble-core.js), [`docs/scramble.js`](../../docs/scramble.js), and [`docs/scramble.html`](../../docs/scramble.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/scramble.html`](../../docs/scramble.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/scramble.html
  ```

- **Controls:** Move up and down with the Up/Down arrows or W/S. Hold Space to fire forward, and hold B to drop bombs. R starts a new game. On touch, hold an up or down button, and hold Fire or Bomb.
- **Rules:** Fly through three forced-scrolling caves. Avoid the rock ceilings and floors, enemy drones, and enemy fire. The fuel gauge drains constantly; bomb the red fuel tanks to refill it (forward shots also work). Reach the end of each cave to advance. A crash, enemy hit, or empty tank costs a life; the run continues from the current cave. Three lives.
- **Scoring:** A drone is worth 100, a fuel tank 150, and clearing a cave 500 times the cave number. Finishing all three adds 1,500 plus 300 per remaining life. The best final score is stored in `localStorage` under `wlmg-scramble-best`.
- **Not in v0.1:** The original six-stage route, rocket bases, the full enemy roster, music, two-player mode, and online scores. The three caves reuse the same rules with tighter rock patterns and more fire.
- **Assets and credits:** No external assets. The cave, rocks, ship, drones, fuel tanks, bullets, bombs, particles, and banners are drawn on a canvas. This is an original small interpretation of the forced-scrolling cave shooter.
- **What I learned:** The cave is the clock. You do not decide when the next rock arrives, so forced scrolling turns positioning into a constant, small negotiation with the future. The other lesson is that bombs are a second verb: shooting clears the air while bombing feeds the tank, and both compete for the same moments.
- **Tuning:** Cave generation, scroll speed, fuel drain, bomb and fire timers, enemy speed, lives, and scoring live in `docs/scramble-core.js`; canvas art, HUD, touch controls, log, effects, best score, and result card live in `docs/scramble.js`.
