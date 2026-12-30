# Make Trax, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/make-trax-core.js`](../../docs/make-trax-core.js), [`docs/make-trax.js`](../../docs/make-trax.js), and [`docs/make-trax.html`](../../docs/make-trax.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/make-trax.html`](../../docs/make-trax.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/make-trax.html`.
- **Controls:** Move with the arrow keys or WASD; R restarts. On touch, hold ▲ Up, ▼ Down, ◀ Left, or ▶ Right.
- **Rules:** Paint every floor tile in three 15×11 mazes (77, 82, and 77 tiles) with a paint roller that moves along corridors at 150 units per second and turns at cell centers (pressing the opposite direction mid-corridor reverses it). New tiles score 10 points. Fish patrol at 84/78, 94/88/82, or 104/98/92/86 units per second (2, 3, or 4 fish) and cost a life on contact. The eraser cat moves at 66, 74, or 82 units per second, costs a life on contact, and every 1.6 seconds scrubs one painted tile back to bare floor. A hit costs one of three lives and returns the roller to the start with 1.7 seconds of invulnerability. Clearing mazes 1, 2, and 3 awards 500, 1,000, and 1,500 points; clearing the third adds 1,500 plus 300 per remaining life and wins the run. Best score is stored under `wlmg-make-trax-best`.
- **Not in v0.1:** The original's exact maze layouts and enemy types, bonus items, two-player mode, and sound.
- **Assets and credits:** All art is original canvas drawing (neon maze frame, tile states, paint roller character, fish, eraser cat, splashes, particles, banners).
- **What I learned:** Coverage turns the maze itself into the progress bar, and a cooldown-limited eraser makes old routes matter without making completion impossible.
- **Tuning:** Grid mazes, fish/eraser speeds, erase cooldown, scoring, lives, and patrol logic live in `docs/make-trax-core.js`; rendering, HUD, input, log, effects, best score, and result card live in `docs/make-trax.js`.
