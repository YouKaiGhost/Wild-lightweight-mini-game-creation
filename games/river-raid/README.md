# River Raid, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/river-raid-core.js`](../../docs/river-raid-core.js), [`docs/river-raid.js`](../../docs/river-raid.js), and [`docs/river-raid.html`](../../docs/river-raid.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/river-raid.html`](../../docs/river-raid.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/river-raid.html`.
- **Controls:** Steer with Left/Right or A/D; hold Space, F, or J to fire; R restarts. On touch, hold Left/Right to steer and hold Fire to shoot.
- **Rules:** Fly up a winding river across three sectors. Touching either bank costs a life. Fuel drains continuously; flying over a golden fuel depot refills 35 fuel and scores 50 × stage. Ships (100 × stage), two-hit tanks (150 × stage), and bridges (500 × stage, 5 HP) can be shot. Each sector ends at a bridge that stops the scroll until destroyed; destroying it clears the sector and adds 300 × stage. Running out of fuel or hitting a bank costs a life, resets the jet to river center, and grants 1.5 seconds of invulnerability. Three sectors, three lives; clearing the third adds 1,500 plus 250 per remaining life. Best score is stored under `wlmg-river-raid-best`.
- **Not in v0.1:** Original's full continuous map, helicopters, balloons, exact bridge/enemy layouts, and sound.
- **Assets and credits:** All art is original canvas drawing (river, banks, trees, jet, ships, tanks, bridges, fuel depots, particles).
- **What I learned:** Flying over fuel is a routing decision, and bridges turn scrolling into a checkpoint while fuel keeps draining.
- **Tuning:** Geometry, speeds, fuel drain/refill, objects, stages, scoring, and lives live in `docs/river-raid-core.js`; rendering, HUD, input, log, effects, best score, and result card live in `docs/river-raid.js`.
