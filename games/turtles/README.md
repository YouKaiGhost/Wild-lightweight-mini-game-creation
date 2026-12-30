# Turtles, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/turtles-core.js`](../../docs/turtles-core.js), [`docs/turtles.js`](../../docs/turtles.js), and [`docs/turtles.html`](../../docs/turtles.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/turtles.html`](../../docs/turtles.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/turtles.html`.
- **Controls:** Arrow keys or WASD move (one tile per 0.125 s); R restarts. On touch, hold the four on-screen direction buttons.
- **Rules:** An 11×11 tide-pool maze holds 8 baby turtles, an exit at (5,5), and 3 chasing enemies. Walk onto a baby to pick it up; the carry limit is 4, and walking onto a baby while full leaves it in place. Step onto the exit to drop off every carried baby for 150 points each. Rescue all 8 to win; clearing trips of up to 4 require at least two deliveries. Enemies chase by breadth-first search on 1.35, 1.5, and 1.25 s step timers. A catch costs a life, scatters every carried baby back to its home tile, respawns the mother at (1,1), and grants 1.4 s invulnerability; you have 3 lives. Winning adds 1,000 points plus 300 per remaining life (maximum 3,100). The best score is stored under `wlmg-turtles-best`.
- **Not in v0.1:** The original's zoo cages, rolling-out exit, multiple enemy types, level variants, and sound.
- **Assets and credits:** All original canvas art (tide-pool maze walls and checked floor, glowing exit triangle, mother turtle with shell and carried-baby pips, eight small baby turtles, three clawed enemies, bubbles, particles, rings, popups, and banners).
- **What I learned:** A carry limit turns one rescue route into a series of return trips, and scattering carried babies on a hit makes a full shell a real gamble rather than a free bonus.
- **Tuning:** Map, movement, pickup/capacity/drop-off, enemy BFS/timers, scattering, lives, bonuses, and logs live in `docs/turtles-core.js`; rendering, HUD, input, effects, best score, and result card live in `docs/turtles.js`.
