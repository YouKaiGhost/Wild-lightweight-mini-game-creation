# Stampede, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/stampede-core.js`](../../docs/stampede-core.js), [`docs/stampede.js`](../../docs/stampede.js), and [`docs/stampede.html`](../../docs/stampede.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/stampede.html`](../../docs/stampede.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/stampede.html`.
- **Controls:** Up/Down arrows or W/S switch lanes; Space, X, or K lashes the lasso; R restarts. On touch, use Up, Down, and Lasso.
- **Rules:** Ride along four prairie trails while calves, golden calves, and black bulls run in from the right. Lasso triggers a 0.24 s rope at the nearest target in your lane between x=150 and x=330, with a 0.34 s cooldown. A white calf is worth 100 points and a rare golden calf 300. Lassoing a bull, letting a bull reach you, or letting a calf run past the left edge costs one life (with 1 second of invulnerability after a hit); lassoing a bull or touching a bull also removes it. You start with 3 lives. Every four calves roped raises herd speed by 16 units/s from 132 up to 268, and spawns accelerate from 1.22 s toward 0.62 s. Running out of lives ends the run; the best score is stored under `wlmg-stampede-best`.
- **Not in v0.1:** The original's ranch/ranch-hand presentation, difficulty switches, and sound.
- **Assets and credits:** All original canvas art (sunset sky, sun, mesas, fence, four dirt trails, galloping horse and cowboy, calves, golden calves, horned bulls, lasso rope, dust, popups, and banners).
- **What I learned:** A cheap whiff (short cooldown) and an expensive mistake (lost life) create clear target-priority decisions, while speeding up the herd makes lane spacing feel increasingly tight.
- **Tuning:** Lane geometry, spawn rates, speeds, scoring, lasso window, collisions, and logs live in `docs/stampede-core.js`; rendering, HUD, input, effects, best score, and result card live in `docs/stampede.js`.
