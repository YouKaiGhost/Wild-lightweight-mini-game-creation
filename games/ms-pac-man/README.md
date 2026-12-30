# Ms. Pac-Man, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/ms-pac-man-core.js`](../../docs/ms-pac-man-core.js), [`docs/ms-pac-man.js`](../../docs/ms-pac-man.js), and [`docs/ms-pac-man.html`](../../docs/ms-pac-man.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/ms-pac-man.html`](../../docs/ms-pac-man.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/ms-pac-man.html`.
- **Controls:** Arrow keys or WASD steer; R restarts. On touch, hold the four direction buttons.
- **Rules:** Clear three courses (Cherry Course, Strawberry Course, Orange Course), each with 102 pellets (98 dots worth 10, 4 power pellets worth 50). Ms. Pac-Man starts with 3 lives and turns at the next open tile center for any direction pressed in advance. The four ghosts use different targets: red chases directly, pink aims three tiles ahead, cyan reflects the red ghost's position across the player, and orange chases from afar but retreats to its corner within 4 tiles. Power pellets make ghosts scared for 7 s; eating ghosts scores 200, 400, 800, then 1,600 (capped) and respawns them at their start after 2.2 s. Each course spawns two bonus fruits after about 30% and 65% of pellets are eaten; the fruit bounces along the center row (row 9) for 9 s and is worth 100, 300, or 500 points. A ghost hit outside power mode costs a life; a lost life resets actors to their starts with 1.5 s of invulnerability while keeping eaten pellets and the current fruit. Clearing a course awards 500 points; clearing all three adds 1,000 plus 300 per remaining life. Ghost speeds rise each course. Best final score is stored under `wlmg-mspac-best`.
- **Not in v0.1:** The arcade's intermission cutscenes, warp tunnels, multiple maze layouts, ghost-house release logic, and sound.
- **Assets and credits:** All original canvas art (neon blue maze, pellets and pulsing power pellets, cherry/strawberry/orange fruits, bow-wearing maze muncher, four colored ghosts with eyes and frightened faces, side panels for bonus fruit, ghost states, remaining power pellets, and ghost chain, plus sparks/rings/popups).
- **What I learned:** Four simple targeting rules make one small maze feel different depending on which ghost is near, and bonus fruits that appear at pellet thresholds turn route choice into a timed risk.
- **Tuning:** Maze, ghost targets, speeds, power duration, fruit thresholds/life/value, scoring, lives, and events live in `docs/ms-pac-man-core.js`; rendering, HUD, input, log, effects, best score, and result card live in `docs/ms-pac-man.js`.
