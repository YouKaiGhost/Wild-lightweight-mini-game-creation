# Adventures of Lolo, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/lolo-core.js`](../../docs/lolo-core.js), [`docs/lolo.js`](../../docs/lolo.js), and [`docs/lolo.html`](../../docs/lolo.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/lolo.html`](../../docs/lolo.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/lolo.html`.
- **Controls:** Arrows or WASD move one grid cell; X, C, or K casts a magic shot; R restarts. On touch, hold the arrow buttons and tap Cast in the middle of the pad.
- **Rules:** Clear three single-screen tower rooms (Tower Gate, Garden Vault, Jewel Chamber) with 3 lives. Lolo steps every 0.14 s and can push (not pull) one emerald block or egg one cell if the destination is free of walls, blocks, monsters, unopened chests, and untaken hearts. Rooms hold 3, 4, and 5 hearts worth 100 points each; collecting all of them opens the chest, and stepping onto the open chest clears the room. One special golden heart per room grants 2 magic shots (max 6). Shots travel in Lolo's facing direction with a 0.28 s cooldown and stop at walls, blocks, chests, monsters, or eggs: an active monster becomes an egg for 6 s, and shooting an egg removes it for 4 s before it respawns at home when free. Monsters patrol corridors and reverse when blocked. Touching an active monster or letting one step into Lolo costs one of 3 lives; respawn returns to the room start with 1.5 s of invulnerability while hearts, score, shots, and an opened chest stay, and blocks and monsters reset. Each room awards 500 points; clearing all three adds 1,000 plus 300 per remaining life. Best score is stored under `wlmg-lolo-best`.
- **Not in v0.1:** The original's 50 rooms, many enemy types and line-of-sight hazards, one-way arrows, water/raft puzzles, and sound.
- **Assets and credits:** All original canvas art (three checkerboard tower-room palettes, stone wall blocks, Lolo, heart tiles with golden special hearts, emerald blocks, locked and open jewel chests, imp/goblin/shade monsters, eggs with timer rings, magic-shot beams, particles).
- **What I learned:** When hearts alone open the chest, enemies become routing problems rather than targets; turning one into an egg adds a pushable block to the Sokoban kit, and resetting blocks on a hit while keeping hearts and shots makes dead ends cheap to retry.
- **Tuning:** Room maps, enemy patrols, movement, magic-shot/egg rules, scoring, lives, and events live in `docs/lolo-core.js`; rendering, HUD, input, log, effects, best score, and result card live in `docs/lolo.js`.
