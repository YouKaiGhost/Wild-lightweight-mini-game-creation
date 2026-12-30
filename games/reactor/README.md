# Reactor, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/reactor-core.js`](../../docs/reactor-core.js), [`docs/reactor.js`](../../docs/reactor.js), and [`docs/reactor.html`](../../docs/reactor.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/reactor.html`](../../docs/reactor.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/reactor.html`.
- **Controls:** Arrow keys or WASD move the field cursor; Space, X, or K flips polarity (attract/repel); R restarts. On touch, hold the direction buttons and tap Flip polarity.
- **Rules:** A 60-second, three-wave containment run with 3 lives. Move the field cursor (330 px/s, clamped inside 210 px of center) inside a 236-radius circular arena. The cursor's field accelerates the particle toward it (attract) or away from it (repel) by up to 780 px/s² with drag 0.045/s, max speed 500 px/s, and wall restitution 0.86. Hit each of five control rods orbiting at radius 176 to disable it for 250 points. Clearing all five earns a 500-point wave bonus. Waves speed up rod rotation (0.34, 0.52, 0.70 rad/s) and grow the deadly core from 44 to 56 to 68 px. Touching the core (within core radius + 6 px) costs a life and resets both particle and cursor with 0.9 s invulnerability. Clearing wave 3 wins and adds 1,000 points plus 300 per remaining life. The timer ending or losing all lives ends the run; the best score is stored under `wlmg-reactor-best`.
- **Not in v0.1:** The original's spinning bumpers, enemy ships, coolant tower, arcade cabinet art, and sound.
- **Assets and credits:** All original canvas art (circular reactor chamber, rotating grid rings, hazard-striped core, orbiting control rods, field-cursor plus/minus rings, dashed field link, glowing particle with trail and invulnerability ring, particles, rings, popups, and banners).
- **What I learned:** Splitting control into moving the field point and flipping its polarity makes steering feel like herding, while a core that grows each wave invalidates earlier safe routes.
- **Tuning:** Chamber geometry, cursor speed/clamp, field force/drag/bounces, rods, core sizes, waves, lives, bonuses, and logs live in `docs/reactor-core.js`; rendering, HUD, input, effects, best score, and result card live in `docs/reactor.js`.
