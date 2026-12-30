# Galaxian, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/galaxian-core.js`](../../docs/galaxian-core.js), [`docs/galaxian.js`](../../docs/galaxian.js), and [`docs/galaxian.html`](../../docs/galaxian.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/galaxian.html`](../../docs/galaxian.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/galaxian.html`.
- **Controls:** Move with Left/Right or A/D; fire with Space, F, or J (up to two shots with a short cooldown); R restarts. On touch, hold ← Move / Move → and hold Fire.
- **Rules:** Break three waves of 28 aliens each (7 columns × 4 rows) with three lives. Each wave has 25 drones (50 points), two gold escorts (100 points), and one red flagship worth 100, 200, or 300 points when two, one, or zero escorts remain. The formation sways left and right, aliens peel off and dive at the player on curved paths (returning to their slot if they survive), and formation aliens fire aimed shots. Enemy shots and diving aliens cost a life and grant 1.8 seconds of invulnerability. Clearing waves 1, 2, and 3 awards 400, 800, and 1,200 points; clearing the third adds 1,500 plus 300 per remaining life and wins the run. Best score is stored under `wlmg-galaxian-best`.
- **Not in v0.1:** The original's exact enemy counts and flagship-dive formations, flagship rescue mechanics, challenge stages, and sound.
- **Assets and credits:** All art is original canvas drawing (starfield, nebula, alien formation ships, fighter, bullets, particles, banners).
- **What I learned:** Escort-count flagship scoring turns target order into a small decision, and curved dive paths make a fixed formation feel alive.
- **Tuning:** Wave geometry, speeds, dive/fire timers, scoring, lives, and bonuses live in `docs/galaxian-core.js`; rendering, HUD, input, log, effects, best score, and result card live in `docs/galaxian.js`.
