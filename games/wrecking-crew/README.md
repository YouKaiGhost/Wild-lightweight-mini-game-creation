# Wrecking Crew, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/wrecking-core.js`](../../docs/wrecking-core.js), [`docs/wrecking.js`](../../docs/wrecking.js), and [`docs/wrecking-crew.html`](../../docs/wrecking-crew.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/wrecking-crew.html`](../../docs/wrecking-crew.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/wrecking-crew.html`.
- **Controls:** Left/Right or A/D walks; Up/Down or W/S climbs ladders; Space, X, C, or K swings the hammer; R restarts. There is no jump. On touch, use the direction pad and tap Swing hammer.
- **Rules:** Clear three construction sites with 3 lives. Floors sit at y=600, 480, 360, and 240; ladders are the only way up or down (climb within 16 units of a ladder at 170 units/s). Hammer swings (0.25 s cooldown) hit 30 units ahead and 22 above the feet, breaking the closest brick within 38×44 for 100 points or bashing a rival within 40×44 for 200 points. Clear all bricks to finish a stage: stages have 6, 8, and 10 bricks and 1, 2, 2 patrolling rivals. Stage clears award 500 and load the next stage with 0.8 s safety. Touching a rival costs a life and resets you to stage start with 1.5 s of invulnerability while keeping broken bricks. Clearing all three sites adds 1,000 plus 300 per remaining life. Best score is stored under `wlmg-wrecking-crew-best`.
- **Not in v0.1:** The original's bonus stages, varied wall layouts, two-player mode, and sound.
- **Assets and credits:** All original canvas art (construction skyline with crane, steel-and-plank floors, hazard stripes, ladders, red brick panels, hard-hat builder and rivals, debris and dust).
- **What I learned:** Removing the jump turns four plain floors into ladder-route planning, and a short hammer cooldown makes positioning matter more than pressing the swing button quickly.
- **Tuning:** Stage layouts, ladders, bricks, rivals, hammer reach, scoring, lives, and events live in `docs/wrecking-core.js`; rendering, HUD, input, log, effects, best score, and result card live in `docs/wrecking.js`.
