# Missile Command, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/missile-core.js`](../../docs/missile-core.js), [`docs/missile.js`](../../docs/missile.js), and [`docs/missile.html`](../../docs/missile.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/missile.html`](../../docs/missile.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/missile.html
  ```

- **Controls:** Click or tap where the explosion should happen. The nearest surviving battery with ammo fires. R starts a new game.
- **Rules:** Defend six cities through three waves of incoming missiles. Each battery has ten shots; the batteries share the defense. An interceptor explodes in a growing then shrinking circle and destroys any enemy missile inside it. An enemy that reaches the ground destroys its target city or battery. If every city is lost, the game ends.
- **Waves and scoring:** Intercepting a missile is 25 points. Clearing a wave adds 25 points per surviving city. Finishing the third wave adds 200 plus 50 per surviving city. The best score is stored in `localStorage` under `wlmg-missile-best`.
- **Not in v0.1:** Smart bombs, bombers, satellites, difficulty levels, sound, and online leaderboards.
- **Assets and credits:** No assets from the original game. Inspired by Atari's Missile Command; the radar, cities, batteries, trails, and explosions here are drawn on a canvas.
- **What I learned:** Interception is just a distance check against a radius that changes over time. The tension comes from the ammo budget: every explosion is cheap to draw but expensive to spend.
- **Tuning:** Wave counts, speeds, spawn intervals, battery ammo, explosion radius, scoring, and wave bonuses live in `docs/missile-core.js`; radar art, crosshair, pointer input, HUD, notices, and overlays live in `docs/missile.js`.
