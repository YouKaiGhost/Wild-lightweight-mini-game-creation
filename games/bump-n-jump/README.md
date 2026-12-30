# Bump 'n' Jump, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/bump-n-jump-core.js`](../../docs/bump-n-jump-core.js), [`docs/bump-n-jump.js`](../../docs/bump-n-jump.js), and [`docs/bump-n-jump.html`](../../docs/bump-n-jump.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/bump-n-jump.html`](../../docs/bump-n-jump.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/bump-n-jump.html
  ```

- **Controls:** Steer with Left/Right or A/D. Press Space, Enter, J, or X (or tap Jump) to jump. On touch, hold Left or Right and tap Jump. R starts a new game.
- **Rules:** The road scrolls toward the car at the stage's scroll speed while barriers and water gaps slide down the road; rival cars approach faster. Jumping gives the car a height value: barriers are cleared above 22 height, water gaps above 18, and landing on a rival while descending (positive height, falling) crushes it for 300 times the stage number and bounces the car back upward. Touching a barrier, water gap, or rival while grounded costs a life, clears the road, recenters the car, resets the spawn timers, and grants a short invulnerability window while keeping distance and score. Reaching the stage distance goal clears the stage. Three stages add scroll speed, spawn frequency, rival approach speed, and distance.
- **Scoring:** Each rival crushed is worth 300 times the stage number, clearing a stage adds 500 times the stage number, and finishing the third stage adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-bump-n-jump-best`.
- **Not in v0.1:** The original arcade's exact road layouts, islands, split routes, rival car variety, music, and two-player mode. All three stages reuse the same four-lane road, barrier, water gap, and rival car patterns with higher speeds and tighter spawns.
- **Assets and credits:** No external assets. The scrolling grass, trees, road, curbs, lane dashes, water gaps, striped barriers, rival cars, player car, shadow, particles, and banners are drawn on a canvas. This is an original small interpretation of driving along a scrolling road, jumping hazards, and crushing rival cars from above.
- **What I learned:** Jumping is both dodge and attack: the same hop clears water gaps and barriers, but landing it on a rival car turns it into points and a free bounce. Top-down collisions need height: because everything is drawn flat, the jump adds a height value that gates each obstacle, so below the threshold it is a crash, above it is safe passage, and landing inside it is a crush.
- **Tuning:** Road bounds, car size and speed, jump velocity and gravity, bounce strength, clear heights, rival points, stage distances, scroll speeds, spawn intervals, rival approach speeds, barrier probability, scoring, and lives live in `docs/bump-n-jump-core.js`; canvas art, road and car rendering, HUD, touch controls, log, effects, best score, and result card live in `docs/bump-n-jump.js`.
