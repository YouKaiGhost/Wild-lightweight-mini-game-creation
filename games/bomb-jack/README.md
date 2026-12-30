# Bomb Jack, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/bomb-jack-core.js`](../../docs/bomb-jack-core.js), [`docs/bomb-jack.js`](../../docs/bomb-jack.js), and [`docs/bomb-jack.html`](../../docs/bomb-jack.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/bomb-jack.html`](../../docs/bomb-jack.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/bomb-jack.html`.
- **Controls:** Move with Left/Right or A/D; press Space, Up, or W to jump and hold to float slowly; R restarts. On touch, hold ← Move / Move → and hold Jump to leap and float.
- **Rules:** Clear 10 bombs on each of three one-way-platform stages. Only the glowing next bomb can be collected; bombs score 100 × the current chain (×1 up to ×10), the chain rises by one per bomb, and it resets to ×1 after 7 seconds without the next bomb or when a mummy hits. Holding jump caps fall speed at 95 units/s against normal gravity and keeps full air steering. Mummies patrol platforms and the floor; contact costs one of three lives and returns Jack to the start with 1.7 seconds of invulnerability. Stages have 3, 4, and 5 mummies. Clearing stages 1, 2, and 3 awards 500, 1,000, and 1,500 points; clearing the third adds 1,500 plus 300 per remaining life and wins the run. Best score is stored under `wlmg-bomb-jack-best`.
- **Not in v0.1:** The original's exact bonus disk mechanics, roaming enemies beyond mummies, pyramid bonus rounds, two-player mode, and sound.
- **Assets and credits:** All original canvas art: twilight pyramid backdrop, temple columns, golden platforms, bombs with fuses and order badges, mummies, caped Jack, particles, and banners.
- **What I learned:** Holding jump turns a fixed hop into a long steering window, and forcing bombs in order turns a single-screen pickup layout into a route with moving time gates.
- **Tuning:** Physics, float fall speed, chain timing, stage layouts, bomb order, mummy patrols, scoring, and lives live in `docs/bomb-jack-core.js`; rendering, HUD, input, log, effects, best score, and result card live in `docs/bomb-jack.js`.
