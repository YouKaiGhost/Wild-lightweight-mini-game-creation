# Gorf, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/gorf-core.js`](../../docs/gorf-core.js), [`docs/gorf.js`](../../docs/gorf.js), and [`docs/gorf.html`](../../docs/gorf.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/gorf.html`](../../docs/gorf.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/gorf.html`.
- **Controls:** Left/Right arrows or A/D move; hold Space, X, or K to fire (auto-fires at the cooldown); R restarts. On touch, hold Left, Right, or Fire.
- **Rules:** Five missions with 3 lives, 2 player shots in flight, 0.16 s fire cooldown, 640 px/s shots, 310 px/s movement along the bottom, and 1.6 s respawn invulnerability. Any hit clears enemy bullets and respawns you at center. Mission 1 Astro Battles: 16 drifting 100-point aliens and occasional aimed 150 px/s shots. Mission 2 Laser Attack: two bobbing 4-HP laser turrets worth 300 each that fire aimed 170 px/s shots, plus four 100-point aliens. Mission 3 Galaxians: twelve 150-point enemies; every 1.25 s one dives toward you for 2.2 s, firing once mid-dive (175 px/s), then returns if alive. Mission 4 Space Warp: eight 200-point enemies orbiting an ellipse (224×112) and firing aimed 185 px/s shots. Mission 5 Flag Ship: a 14-HP flagship worth 1,000 that sweeps side to side and fires three-way 175 px/s spreads every 0.86 s. Clearing missions 1–4 awards 500 each; clearing the flagship adds 1,000 plus 300 per remaining life and wins. The best score is stored under `wlmg-gorf-best`.
- **Not in v0.1:** The original's speech synthesis, mission-specific bonus screens, arcade cabinet art, and sound.
- **Assets and credits:** All original canvas art (starfield and mission tint, Astro aliens, laser turrets with HP pips, Galaxians with dive state, orbiting warp rings, flagship with health bar, player ship with thruster/shield, shots, particles, rings, popups, and banners).
- **What I learned:** Keeping one shared update loop and only swapping enemy behavior per mission makes five distinct stages tractable, while the two-shot cap keeps a busy screen readable.
- **Tuning:** Missions, enemy movement/fire, shots, hits, lives, bonuses, and logs live in `docs/gorf-core.js`; rendering, HUD, input, effects, best score, and result card live in `docs/gorf.js`.
