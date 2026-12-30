# Dino, but offline

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/dino-core.js`](../../docs/dino-core.js), [`docs/dino.js`](../../docs/dino.js), and [`docs/dino.html`](../../docs/dino.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/dino.html`](../../docs/dino.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/dino.html
  ```

- **Controls:** Space, ↑, or W to jump; ↓ or S to duck; R to start a new game. On touch, tap the board to jump or hold the Jump / Duck buttons.
- **Rules:** The dino runs automatically once you jump or tap. Cacti must be jumped. Low birds must be ducked under; high birds can be run under, but jumping into them hurts. A collision ends the run. The score is distance divided by 12, and the speed increases with the score.
- **Spawning:** Gaps are measured in time, not fixed pixels. The next obstacle is placed roughly one to one-and-a-half seconds away at the current speed, so the reaction window stays fair as the game accelerates.
- **Best score:** The best score is stored in `localStorage` under `wlmg-dino-best`.
- **Not in v0.1:** Sound, coins, power-ups, day/night palette changes, character unlocks, online leaderboards, and a two-player mode.
- **Assets and credits:** None. The dino, cacti, birds, clouds, hills, and ground are drawn on a canvas.
- **What I learned:** The art and the hitbox should not be the same rectangle. A slightly smaller, separate dino box makes near misses feel fair, and a crouch box that is shorter than the standing box makes the bird rule readable. Spawning in time instead of pixels keeps the game honest when the speed curve climbs.
- **Tuning:** Gravity, jump velocity, speed curve, obstacle sizes, and hitboxes live in `docs/dino-core.js`; drawing, input, score display, local best, and the result overlay live in `docs/dino.js`.
