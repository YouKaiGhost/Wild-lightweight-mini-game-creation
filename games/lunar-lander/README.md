# Lunar Lander, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/lunar-lander-core.js`](../../docs/lunar-lander-core.js), [`docs/lunar-lander.js`](../../docs/lunar-lander.js), and [`docs/lunar-lander.html`](../../docs/lunar-lander.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/lunar-lander.html`](../../docs/lunar-lander.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/lunar-lander.html
  ```

- **Controls:** ← / → or A / D rotate. ↑ / W thrusts. R starts a new game. On touch, hold the rotate and thrust buttons.
- **Rules:** Land upright on the lit pad. The safe window is a small angle, a gentle vertical speed, and limited horizontal drift. Fuel is consumed by thrust. Crashing costs a life and offers a retry; three crashes end the mission. Three pads, then the moon base.
- **Scoring:** A successful landing adds 100 points plus 5 points for each unit of remaining fuel. The best score is stored in `localStorage` under `wlmg-lunar-best`.
- **Not in v0.1:** Terrain deformation, moving pads, multiple thrusters, sound, and online leaderboards.
- **Assets and credits:** No assets from the original game. Inspired by Atari's Lunar Lander; the lander, terrain, pads, stars, and thrust flame here are drawn on a canvas.
- **What I learned:** Gravity is a complete level when there is nowhere to hide. Once the pad is placed, the entire difficulty is in the landing tolerances: angle, vertical speed, and horizontal drift. The fuel meter turns those tolerances into a route plan.
- **Tuning:** Gravity, thrust, rotation, fuel burn, landing tolerances, terrain, pads, lives, and scoring live in `docs/lunar-lander-core.js`; drawing, keyboard/touch input, speed/altitude readout, best score, HUD, and overlays live in `docs/lunar-lander.js`.
