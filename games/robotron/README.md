# Robotron 2084, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/robotron-core.js`](../../docs/robotron-core.js), [`docs/robotron.js`](../../docs/robotron.js), and [`docs/robotron.html`](../../docs/robotron.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/robotron.html`](../../docs/robotron.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/robotron.html
  ```

- **Controls:** WASD or the left pad moves. Arrow keys or the right pad aim and fire. R starts a new game. On touch, use the Move pad with one thumb and the Fire pad with the other.
- **Rules:** Survive waves of robots in one arena. Moving and aiming are independent. Touch a human to rescue them for 250 points; a robot that touches a human erases them. Enemy contact costs one of three lives and restarts the current wave. Clearing every robot adds a wave bonus and spawns a larger, faster wave.
- **Scoring:** Robots are worth 100–300 points, rescued humans 250, and wave clears add a bonus. The best final score is stored in `localStorage` under `wlmg-robotron-best`.
- **Not in v0.1:** Enemy bullets, more robot types, family-rescue bonuses, two-player co-op, sound, and online scores.
- **Assets and credits:** No external assets. The arena grid, pilot, robots, humans, bullets, and particles are drawn on a canvas. This is an original small interpretation of the twin-stick arena.
- **What I learned:** Splitting move and aim into two vectors changes the whole feel: retreating and attacking can happen at once. Humans turn optional points into a countdown, because every second a robot can erase one.
- **Tuning:** Arena size, player speed, fire rate, bullet speed, lives, invulnerability, enemy counts/speeds/HP, human counts, and scoring live in `docs/robotron-core.js`; canvas art, HUD, touch pads, effects, best score, and overlays live in `docs/robotron.js`.
