# Xevious, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/xevious-core.js`](../../docs/xevious-core.js), [`docs/xevious.js`](../../docs/xevious.js), and [`docs/xevious.html`](../../docs/xevious.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/xevious.html`](../../docs/xevious.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/xevious.html`.
- **Controls:** Move with Left/Right or A/D; hold Space, F, or J for lasers; press X, C, or K for a reticle bomb; R restarts. On touch, hold ← Move / Move →, hold Laser, and tap Bomb.
- **Rules:** Fly through three scrolling sectors (1,400, 1,700, and 2,000 units) with three lives. Lasers hit only air enemies: fighters (100 points) dive in zigzags and two-hit bombers (250 points) cross the top. Bombs detonate at the reticle ahead of the ship and hit only ground targets within 46 units: domes (150), tanks (200), and radar towers (300), which scroll down and must be aligned as they cross mid-screen. Bombers and tanks fire aimed shots; shots or aircraft collisions cost a life and reset the ship to bottom center with 1.8 seconds of invulnerability and cleared enemy shots. Clearing sectors 1, 2, and 3 awards 500, 1,000, and 1,500 points; clearing the third adds 1,500 plus 300 per remaining life and wins the run. Best score is stored under `wlmg-xevious-best`.
- **Not in v0.1:** The original's exact terrain maps and enemy formations, Sol Citadel / Andor Genesis boss fights, hidden bonus flags, and sound.
- **Assets and credits:** All art is original canvas drawing (scrolling terrain, rivers, fields, reticle, Solvalou-inspired fighter, air enemies, ground targets, particles, banners).
- **What I learned:** Splitting one trigger into a straight-up laser and a fixed-ahead terrain reticle creates two distinct aiming problems, and scrolling terrain makes the reticle timing readable.
- **Tuning:** Physics, cooldowns, reticle/bomb radius, enemy patterns, spawn timers, scoring, lives, and stage definitions live in `docs/xevious-core.js`; rendering, HUD, input, log, effects, best score, and result card live in `docs/xevious.js`.
