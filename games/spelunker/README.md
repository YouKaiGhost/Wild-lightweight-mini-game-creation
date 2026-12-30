# Spelunker, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/spelunker-core.js`](../../docs/spelunker-core.js), [`docs/spelunker.js`](../../docs/spelunker.js), and [`docs/spelunker.html`](../../docs/spelunker.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/spelunker.html`](../../docs/spelunker.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/spelunker.html`.
- **Controls:** Move with the arrow keys or WASD; Up/Down climbs overlapping ladders; Space jumps; X, C, or K detonates a bomb; R restarts. On touch, use the direction pad, Jump, and Bomb buttons.
- **Rules:** Explore one cave chamber with three lives and 4 bombs. Collect the key (500 points) on the mid platform and reach the glowing exit on the top platform to escape. Two cracked rocks block the route: bombs have a 76-unit radius, destroy cracked rocks (50 points each) and any bat or ghost inside (200 points each), cost one bomb, and have a 0.5-second cooldown; bombs refill on respawn. Two gems (300 points each) sit on the mid platform and bottom-right floor. Falling more than 56 units between supports, falling out of the cave, or touching a patrolling bat or ghost costs a life and resets the explorer to the entrance with 1.6 seconds of invulnerability. Escaping adds 1,000 plus 400 per remaining life. Best score is stored under `wlmg-spelunker-best`.
- **Not in v0.1:** The original's multi-level cave system, air supply, flares, snakes and other hazards, and sound.
- **Assets and credits:** All art is original canvas drawing (cave arches, stone tiles, ladders, cracked rocks, key, gems, glowing exit, explorer with lamp, bat, ghost, bomb blasts, particles).
- **What I learned:** Ladders give a safe way to reset fall height while ledges preserve it, and one bomb resource that clears both route rocks and guarding hazards creates a small spending decision.
- **Tuning:** Tile map, physics, fall limit, bomb radius/cooldown, hazards, scoring, and lives live in `docs/spelunker-core.js`; rendering, HUD, input, log, effects, best score, and result card live in `docs/spelunker.js`.
