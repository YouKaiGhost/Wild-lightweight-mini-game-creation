# Asteroids, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/asteroids-core.js`](../../docs/asteroids-core.js), [`docs/asteroids.js`](../../docs/asteroids.js), and [`docs/asteroids.html`](../../docs/asteroids.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/asteroids.html`](../../docs/asteroids.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/asteroids.html
  ```

- **Controls:** ← / → or A / D rotate. ↑ / W thrusts. Space fires. P pauses or resumes. R starts a new game. On touch, hold rotate / thrust and tap Fire.
- **Rules:** Clear every asteroid without losing three lives. Large rocks split into two medium rocks; medium rocks split into two small rocks. The ship, rocks, and bullets wrap around the screen. A new wave starts after the field is clear.
- **Scoring:** Large rocks are worth 20, medium 50, and small 100. The best score is stored in `localStorage` under `wlmg-asteroids-best`.
- **Not in v0.1:** UFOs, hyperspace, shields, thrust sound, asteroid wave formations, difficulty settings, and online leaderboards.
- **Assets and credits:** None. The ship, rocks, bullets, stars, and background are drawn on a canvas.
- **What I learned:** Wrapping coordinates is easy; wrapping distances is the part that breaks collisions at the seams. Splitting one large rock into two smaller, faster rocks also gives the wave a difficulty curve without adding a new spawner.
- **Tuning:** Ship speed, rotation, bullet life, asteroid radii and scores, splitting, wave spawning, and collision rules live in `docs/asteroids-core.js`; drawing, input, pause, best score, HUD, and overlays live in `docs/asteroids.js`.
