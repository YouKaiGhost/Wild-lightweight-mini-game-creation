# Space Invaders, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/invaders-core.js`](../../docs/invaders-core.js), [`docs/invaders.js`](../../docs/invaders.js), and [`docs/invaders.html`](../../docs/invaders.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/invaders.html`](../../docs/invaders.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/invaders.html
  ```

- **Controls:** ← / → or A / D move. Space fires. P pauses or resumes. R starts a new game. On touch, hold the left/right buttons and tap Fire.
- **Rules:** Clear all five rows of invaders. The formation moves as a group and descends at the edges. Player shots have a short cooldown and at most two can be active. Invaders drop bombs from the bottom of each column; three hits end the run. Clearing a wave starts a faster one.
- **Scoring:** Top rows are worth more. The best score is stored in `localStorage` under `wlmg-invaders-best`.
- **Not in v0.1:** Destructible bunkers, UFO bonuses, sound, difficulty levels, and online leaderboards.
- **Assets and credits:** None. The ship, invaders, bullets, stars, and ground are drawn on a canvas.
- **What I learned:** A formation only needs one timer. As aliens disappear, shortening the shared step interval creates the famous acceleration without giving each invader its own update loop. Limiting active player shots turns firing into a decision instead of a stream.
- **Tuning:** Grid layout, alien speed, player speed, cooldowns, bomb timing, lives, and wave progression live in `docs/invaders-core.js`; drawing, input, pause, score, and overlays live in `docs/invaders.js`.
