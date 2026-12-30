# Joust, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/joust-core.js`](../../docs/joust-core.js), [`docs/joust.js`](../../docs/joust.js), and [`docs/joust.html`](../../docs/joust.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/joust.html`](../../docs/joust.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/joust.html
  ```

- **Controls:** Left / right arrows or A / D move. Up, W, or Space flaps. R starts a new game. On touch, use left, right, and Flap.
- **Rules:** Clear three waves of riders. Flapping sets an upward impulse; gravity pulls you back down. Green platforms can be landed on from above and walked off. When you touch an enemy, the higher rider wins: if your center is above theirs, they are unseated; otherwise you lose a life. You have three lives and respawn at the bottom.
- **Scoring:** Each unseated rider is 100 points, clearing a wave is 100, and finishing the third wave adds 250. The best score is stored in `localStorage` under `wlmg-joust-best`.
- **Not in v0.1:** Eggs, crumbling platforms, different enemy types, lava, sound, and online leaderboards.
- **Assets and credits:** No assets from the original game. Inspired by Williams Electronics' Joust; the arena, platforms, bird mounts, riders, lances, and moon here are drawn on a canvas.
- **What I learned:** A flap feels better as an impulse than as a held force. The joust itself only needs one comparison: which center is higher. That keeps the duel readable and leaves the skill in the approach.
- **Tuning:** Gravity, flap impulse, acceleration, platform positions, wave sizes, collision rule, lives, and scoring live in `docs/joust-core.js`; canvas art, input, HUD, death notice, best score, and overlays live in `docs/joust.js`.
