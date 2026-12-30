# Moon Patrol, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/moon-patrol-core.js`](../../docs/moon-patrol-core.js), [`docs/moon-patrol.js`](../../docs/moon-patrol.js), and [`docs/moon-patrol.html`](../../docs/moon-patrol.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/moon-patrol.html`](../../docs/moon-patrol.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/moon-patrol.html
  ```

- **Controls:** Press Space, Up, or W to jump; press Enter, F, or X to fire. On touch, tap the Jump and Fire buttons. R starts a new game.
- **Rules:** The buggy advances automatically along a scrolling moon road. Obstacles are placed at world positions along the road and slide toward the buggy. Jumping raises the buggy over craters and rocks; firing launches a bullet forward that destroys rocks for 100 points. Crater or rock contact while grounded costs one of three lives, briefly makes the buggy invulnerable, and pushes progress back 70 units. Two checkpoints per sector award 100 points each. Reach the distance goal to clear the sector; goals and obstacle counts increase across three sectors.
- **Scoring:** Shooting a rock or passing a checkpoint is worth 100. Clearing a sector adds 500 times the sector number. Finishing the third adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-moon-patrol-best`.
- **Not in v0.1:** The original arcade's exact scrolling stages, UFOs, enemy tanks, minefields, multiple buggy speeds, music, and two-player mode. All three sectors use the same moon buggy and obstacle types with longer roads and more craters and rocks.
- **Assets and credits:** No external assets. The starry sky, Earth, lunar hills, scrolling ground, craters, rocks, checkpoint flags, moon buggy, bullets, particles, and banners are drawn on a canvas. This is an original small interpretation of driving a moon buggy with jump-and-fire controls through obstacle courses and checkpoints.
- **What I learned:** Two buttons, two answers: jump clears both craters and rocks, but firing clears a rock early and scores, so every obstacle asks whether to spend a jump or a shot. Checkpoints turn survival into pacing: the two flags split each sector into three short runs and turn one long road into a few checkable sprints.
- **Tuning:** Sector goals, obstacle counts and spacing, scroll speed, jump velocity and gravity, fire cooldown, bullet speed, checkpoint and rock bonuses, lives, and scoring live in `docs/moon-patrol-core.js`; canvas art, buggy and lunar rendering, HUD, touch controls, log, effects, best score, and result card live in `docs/moon-patrol.js`.
