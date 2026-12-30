# Chuckie Egg, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/chuckie-egg-core.js`](../../docs/chuckie-egg-core.js), [`docs/chuckie-egg.js`](../../docs/chuckie-egg.js), and [`docs/chuckie-egg.html`](../../docs/chuckie-egg.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/chuckie-egg.html`](../../docs/chuckie-egg.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/chuckie-egg.html`.
- **Controls:** Arrow keys or WASD walk, climb ladders, and board or leave the lift; R restarts. On touch, hold the four direction buttons.
- **Rules:** Clear three coops (Morning Coop, Busy Coop, Hen House), each with 12 eggs worth 100 points. There is no jump: walk on seven wooden floors, climb 12 ladders connecting adjacent floors, and ride the lift on the right edge (it shuttles between floors 1 and 5; press Up/Down near it to board and Left/Right near a floor to step off). Collecting 4 eggs wakes the mother hen; she chases you, and if she touches you while you are not invulnerable she carries one collected egg back to the top-right nest, where it must be collected again. The giant duck hunts you across floors and ladders; touching it costs a life. A lost life respawns you at the bottom left with 2 s of invulnerability, returning the duck and hen home while keeping collected eggs. Clearing a coop awards 500 points; clearing all three adds 1,000 plus 300 per remaining life. Duck, hen, and lift speeds rise each coop. Best final score is stored under `wlmg-chuckie-best`.
- **Not in v0.1:** The original's eight levels and exact lift/egg layouts, multiple hens, mute/duck variants, and sound.
- **Assets and credits:** All original canvas art (barn plank backdrop, golden wooden floors and ladders, cable lift with glowing platform, straw nest, cream eggs, farmer in green overalls, giant white duck, brown mother hen, sparkle/ring/popup effects, and header progress pips).
- **What I learned:** With no jump button, floor routes, ladders, and the moving lift are the whole movement language; waking the hen makes collected eggs a two-way route problem instead of a one-way counter.
- **Tuning:** Floors, eggs, ladders, lift, level speeds, hen timing, scoring, lives, and events live in `docs/chuckie-egg-core.js`; rendering, HUD, input, log, effects, best score, and result card live in `docs/chuckie-egg.js`.
