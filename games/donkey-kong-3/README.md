# Donkey Kong 3, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/donkey-kong-3-core.js`](../../docs/donkey-kong-3-core.js), [`docs/donkey-kong-3.js`](../../docs/donkey-kong-3.js), and [`docs/donkey-kong-3.html`](../../docs/donkey-kong-3.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/donkey-kong-3.html`](../../docs/donkey-kong-3.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/donkey-kong-3.html`.
- **Controls:** Move with Left/Right or A/D; hold Space, F, or J to spray upward; R restarts. On touch, hold ← Move / Move → and hold Spray.
- **Rules:** Hold the upward spray on a swaying Donkey Kong across three rounds while it grows from 70 to 480 units of reach over about 0.4 seconds. Bugs in the cone die instantly: crawlers score 100, bees 150. Donkey Kong has 140, 180, and 220 HP across the three rounds and throws arcing coconuts aimed near the player every 2.1, 1.75, and 1.45 seconds; bugs get faster and spawn more often each round. A bug, bee, or coconut costs one of three lives and grants 1.7 seconds of invulnerability. Clearing rounds 1, 2, and 3 awards 500, 800, and 1,100 points; clearing the third adds 1,500 plus 300 per remaining life and wins the run. Best score is stored under `wlmg-donkey-kong-3-best`.
- **Not in v0.1:** The original's exact greenhouse layout, super-spray canister mechanics, bonus stages, and sound.
- **Assets and credits:** All art is original canvas drawing (greenhouse panes, moon, vines, ceiling beam, Donkey Kong, Stanley, bugs, bees, coconuts, spray cone, particles).
- **What I learned:** A spray stream that grows with hold time gives each round a short-range opener, and showing boss health as a push meter turns steady damage into visible progress.
- **Tuning:** Spray reach/damage, bug spawning, Donkey Kong sway/HP, coconut arcing, scoring, lives, and rounds live in `docs/donkey-kong-3-core.js`; rendering, HUD, input, log, effects, best score, and result card live in `docs/donkey-kong-3.js`.
