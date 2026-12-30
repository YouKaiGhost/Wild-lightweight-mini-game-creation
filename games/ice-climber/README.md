# Ice Climber, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/ice-climber-core.js`](../../docs/ice-climber-core.js), [`docs/ice-climber.js`](../../docs/ice-climber.js), and [`docs/ice-climber.html`](../../docs/ice-climber.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/ice-climber.html`](../../docs/ice-climber.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/ice-climber.html`.
- **Controls:** Left/Right or A/D moves; Space, Up, or W jumps; X, C, or K swings the hammer; R restarts. On touch, hold ◀/▶, tap Jump, and tap Break ice.
- **Rules:** Climb five snowy tiers (110 units apart, jump clears about 120) with 3 lives. Swing the hammer (0.25 s cooldown, target point 30 ahead and 20 above the feet, 36×44 hit window) to smash an ice cube in front of you. Three carrot cubes hold vegetables worth 300 points each; two plain ice cubes give 100 points each. Collect all three vegetables to unlock the summit flag, then reach the igloo on the far right of the top tier to win. Three topis patrol fixed ledges; touching one costs a life and returns you to the bottom with 1.5 s of invulnerability, keeping broken cubes and collected vegetables. Reaching the locked summit shows a reminder. Winning adds 1,000 plus 300 per remaining life. Best score is stored under `wlmg-ice-climber-best`.
- **Not in v0.1:** The original's scrolling mountain stages, moving icicles, condor, two-player mode, and sound.
- **Assets and credits:** All original canvas art (aurora sky, snowy tiers with icicles, glowing ice cubes with vegetables, topis, summit igloo and flag, bundled explorer with hammer, shards and particles).
- **What I learned:** Repeating one 110-unit hop makes height readable without measuring gaps, and encasing each vegetable in an ice cube gives the hammer a clear job tied directly to the summit gate.
- **Tuning:** Platforms, jump/hammer physics, blocks, enemies, scoring, lives, and events live in `docs/ice-climber-core.js`; rendering, HUD, input, log, effects, best score, and result card live in `docs/ice-climber.js`.
