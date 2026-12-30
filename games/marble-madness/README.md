# Marble Madness, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/marble-madness-core.js`](../../docs/marble-madness-core.js), [`docs/marble-madness.js`](../../docs/marble-madness.js), and [`docs/marble-madness.html`](../../docs/marble-madness.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/marble-madness.html`](../../docs/marble-madness.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/marble-madness.html
  ```

- **Controls:** Arrow keys or WASD tilt the board. The marble accelerates in the chosen direction and keeps momentum after release. R starts a new game. On touch, hold a tilt button.
- **Rules:** Reach the glowing goal before the timer runs out. Walls bounce the marble; holes and the timer cost a life and restart the course. You have three lives and three courses. A cleared course adds 100 points plus 5 points per remaining second.
- **Scoring:** Score only comes from clearing courses. The best score is stored in `localStorage` under `wlmg-marble-best`.
- **Scope note:** The physics is a top-down tilt model with 3D-looking blocks and slope zones, not a full 3D marble course. The goal is to keep the momentum/friction feel on one screen.
- **Not in v0.1:** Full 3D height, ramps with real elevation, enemies, split-screen racing, sound, and online leaderboards.
- **Assets and credits:** No assets from the original game. Inspired by Atari Games' Marble Madness; the marble, course, walls, holes, goal, and slopes here are drawn on a canvas.
- **What I learned:** Friction is the real controller: acceleration decides how fast the marble can go, but drag decides whether it can stop. Holes are more interesting than walls because they change route risk without closing the route.
- **Tuning:** Gravity-like acceleration, drag, speed cap, wall restitution, level courses, holes, slopes, timers, lives, and scoring live in `docs/marble-madness-core.js`; drawing, keyboard/touch input, timer HUD, best score, and overlays live in `docs/marble-madness.js`.
