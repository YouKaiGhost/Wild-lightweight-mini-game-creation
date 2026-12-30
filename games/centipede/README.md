# Centipede, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/centipede-core.js`](../../docs/centipede-core.js), [`docs/centipede.js`](../../docs/centipede.js), and [`docs/centipede.html`](../../docs/centipede.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/centipede.html`](../../docs/centipede.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/centipede.html
  ```

- **Controls:** Left / right arrows or A / D move. Space fires. R starts a new game. On touch, hold left, right, or Fire.
- **Rules:** Clear three waves of centipede. Mushrooms take two shots; centipede segments take one. The head bounces down and reverses when it hits a wall or mushroom, and every body segment follows the one ahead. If the centipede reaches the bottom row or touches you, you lose a life and the wave restarts. You have three lives.
- **Scoring:** A segment is 25, a destroyed mushroom is 5, clearing a wave is 100, and finishing the third wave adds 250. The best score is stored in `localStorage` under `wlmg-centipede-best`.
- **Not in v0.1:** Fleas, spiders, scorpions, poisoned mushrooms, split centipedes, sound, and online leaderboards.
- **Assets and credits:** No assets from the original game. Inspired by Atari's Centipede; the garden, mushrooms, centipede, shooter, and bullets here are drawn on a canvas.
- **What I learned:** A following body needs no pathfinding: the head chooses the next cell and each segment copies the one ahead. That single rule handles turns, drops, and the whole chain bending around mushrooms.
- **Tuning:** Grid size, wave lengths, mushroom counts, movement and fire delays, bullet speed, lives, and scoring live in `docs/centipede-core.js`; canvas art, input, HUD, notices, and overlays live in `docs/centipede.js`.
