# Solomon's Key, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/solomon-core.js`](../../docs/solomon-core.js), [`docs/solomon.js`](../../docs/solomon.js), and [`docs/solomon.html`](../../docs/solomon.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/solomon.html`](../../docs/solomon.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/solomon.html`.
- **Controls:** Left/Right or A/D moves; Space, Up, or W jumps; X, C, or K conjures a rune block; Z, V, Down, or S breaks a rune block; R restarts. On touch, hold ◀/▶ and tap Jump, Make block, or Break block.
- **Rules:** Clear three 15×12-cell temple rooms with 3 lives. Conjure a 40-unit rune block in the next cell ahead at foot level (up to 3 active blocks; a fourth fades the oldest; 0.16 s cooldown) and jump staircase-style onto higher ledges or across gaps. Break removes a rune block directly in front. Each room hides a key (400 points) that opens the glowing door and one gem (300 points; 3 total). Fire imps patrol fixed floor segments and turn at the ends. Touching an imp or falling into a pit costs a life, clears active blocks, and respawns Dana at the room start with 1.5 s of invulnerability. Clearing rooms 1 and 2 awards 500 points each; escaping room 3 adds 1,000 plus 300 per remaining life. Score, lives, and gems carry over while keys, blocks, and imps reset. Best score is stored under `wlmg-solomon-best`.
- **Not in v0.1:** The original's larger room set, moving blocks, fairies, boss rooms, and sound.
- **Assets and credits:** All original canvas art (arcane temple, stone grid tiles, golden rune blocks, keys, gems, fire imps, sealed doors, wizard Dana, particles).
- **What I learned:** A single jump-and-make rhythm lets the player build a three-step staircase, while limiting and erasing blocks keeps that staircase a route to remember rather than permanent terrain.
- **Tuning:** Room grids, physics, block rules, scoring, lives, and events live in `docs/solomon-core.js`; rendering, HUD, input, log, effects, best score, and result card live in `docs/solomon.js`.
