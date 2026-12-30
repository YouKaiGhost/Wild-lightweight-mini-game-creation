# Fire, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/fire-game-and-watch-core.js`](../../docs/fire-game-and-watch-core.js), [`docs/fire-game-and-watch.js`](../../docs/fire-game-and-watch.js), and [`docs/fire-game-and-watch.html`](../../docs/fire-game-and-watch.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/fire-game-and-watch.html`](../../docs/fire-game-and-watch.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/fire-game-and-watch.html`.
- **Controls:** Hold Left/Right arrows or A/D to slide the trampoline; R restarts. On touch, hold the Left or Right button.
- **Rules:** Slide the 104-px-wide trampoline (center clamped to 84–636, speed 390 px/s) along y=520. Jumpers fall from six windows toward the street at y=604. A jumper crossing the trampoline line with |x − trampoline center| ≤ 54 is caught: a regular jumper scores 100, a golden jumper 200, and a catch within 12 px of center is Perfect for +50 bonus. Catch radius 55+ counts as a miss; a jumper reaching y=604 costs one life. You start with three lives and the run ends when all three are lost. Every save raises fall speed (205 + 4.2/save, capped at 430 px/s), and after four saves jumpers can drift up to ±22 px/s; spawn intervals shorten from 1.5 s toward 0.68 s. The best score is stored under `wlmg-fire-best`.
- **Not in v0.1:** The original's LCD segments, two-mode Game A/Game B split, alarm/time display, and beeps.
- **Assets and credits:** All original canvas art (night sky and skyline, burning brick building with six-window grid, animated roof flames, smoke, glowing windows, flailing jumpers and golden jumpers, two firefighters carrying a curved trampoline, fire truck, particles, popups, and banners).
- **What I learned:** Keeping a wide catch zone and a narrow perfect zone on one axis gives both fairness and an optional skill bonus, while measuring the catch window in pixels lets faster falls shorten decision time without shrinking the target.
- **Tuning:** Trampoline geometry/speed, spawn intervals, jumper speeds/drift, catch thresholds, scoring, lives, and logs live in `docs/fire-game-and-watch-core.js`; building/trampoline/jumper rendering, HUD, input, effects, best score, and result card live in `docs/fire-game-and-watch.js`.
