# Nuts & Milk, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/nuts-milk-core.js`](../../docs/nuts-milk-core.js), [`docs/nuts-milk.js`](../../docs/nuts-milk.js), and [`docs/nuts-milk.html`](../../docs/nuts-milk.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/nuts-milk.html`](../../docs/nuts-milk.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/nuts-milk.html`.
- **Controls:** Left/Right or A/D moves; Space, Up, or W jumps; R restarts. On touch, hold ◀/▶ and tap Jump.
- **Rules:** Clear three stages alternating Meadow, Orchard, and Meadow with 3 lives. Each stage has 4 treats on raised platforms (milk bottles in the Meadow, apples in the Orchard) worth 200 points each; touching all 4 clears the stage. Platforms sit 110 units above the floor below (jump apex about 120). Critters patrol fixed spans (1, 2, and 2 across the stages); touching one costs a life and respawns you at stage start with 1.5 s of invulnerability while keeping collected items. Clearing a stage awards 500 points; clearing stage 3 adds 1,000 plus 300 per remaining life. Best score is stored under `wlmg-nuts-milk-best`.
- **Not in v0.1:** The original's many scrolling stages, bonus rounds, two-player mode, and sound.
- **Assets and credits:** All original canvas art (meadow and orchard backdrops, hills, trees, grass and autumn platforms, milk bottles and apples, patrolling critters, cap-wearing collector, particles).
- **What I learned:** Alternating two visual themes with one shared rule set makes a second stage feel new without teaching new controls, and four pickups on two tiers make a compact up-and-across route where mistakes cost time rather than collection progress.
- **Tuning:** Stage layouts, physics, items, critters, scoring, lives, and events live in `docs/nuts-milk-core.js`; rendering, HUD, input, log, effects, best score, and result card live in `docs/nuts-milk.js`.
