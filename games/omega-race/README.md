# Omega Race, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/omega-race-core.js`](../../docs/omega-race-core.js), [`docs/omega-race.js`](../../docs/omega-race.js), and [`docs/omega-race.html`](../../docs/omega-race.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/omega-race.html`](../../docs/omega-race.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/omega-race.html`.
- **Controls:** Left/Right arrows or A/D rotate; hold Up arrow or W for thrust; Space, X, or K fires; R restarts. On touch, hold Rotate, hold Thrust, and tap Fire.
- **Rules:** Clear three waves in a 668×542 arena around a 196×212 central block. Your ship starts at the upper left with 3 lives and rotates at 3.6 rad/s. Thrust adds 255 units/s² along the nose, drag slows it at 0.35/s, top speed is 310 units/s, and the ship bounces off the outer walls and central block at 86% speed. You can have 2 shots in flight; each travels at 560 units/s, lasts 1.8 s, and can bounce twice before expiring. Droids (4/5/6 across the waves) orbit the central block and are worth 100 points; command ships (1/2/2) are worth 200 and fire aimed bullets at 150/170/190 units/s on 2.2/1.9/1.6 s timers; mines (1/2/3) are worth 50. Any enemy or enemy-bullet hit costs a life and respawns you at the start with 2 seconds of invulnerability; losing the last life ends the run. Clearing a wave awards 500 points. Clearing wave 3 ends the game as a win and adds 1,000 points plus 300 per remaining life. The best score is stored under `wlmg-omega-best`.
- **Not in v0.1:** Original arcade cabinet styling, arcade operator/multi-player options, and sound.
- **Assets and credits:** All original canvas art (starfield, glowing outer walls and central block, rotating Omega emblem, cyan player ship with thrust flame, orange droids, pink command ships, yellow mines, glowing shots and effects, wave/result banners).
- **What I learned:** Inertia makes aiming a steering problem, and the two-bounce, two-shot limit turns the central block into both cover and a bank-shot surface.
- **Tuning:** Arena geometry, waves, movement, bullets, scoring, collisions, and logs live in `docs/omega-race-core.js`; rendering, HUD, controls, effects, best score, and result card live in `docs/omega-race.js`.
