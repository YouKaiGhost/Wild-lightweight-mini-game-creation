# Pitfall!, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/pitfall-core.js`](../../docs/pitfall-core.js), [`docs/pitfall.js`](../../docs/pitfall.js), and [`docs/pitfall.html`](../../docs/pitfall.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/pitfall.html`](../../docs/pitfall.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/pitfall.html`.
- **Controls:** Run with Left/Right or A/D; jump with Space, Up, or W; R restarts. On touch, hold Run ← or Run → and tap Jump.
- **Rules:** Cross eight jungle screens and reach the temple gate before the 150-second clock runs out. Narrow pits (up to 120 units) and logs are cleared with a running jump; five hanging vines swing you across the 190-200 unit pits automatically and release at the far side (jump releases early). Rolling logs patrol marked stretches. Touching a log or falling in a pit costs one of three lives and respawns you at the last checkpoint with brief invulnerability. Collect money bags (2,000), silver bars (3,000), gold bars (4,000), and diamonds (5,000). Running out of time ends the run. Clearing adds 100 per whole second left plus 1,000 per remaining life. Best score is stored under `wlmg-pitfall-best`.
- **Not in v0.1:** The original's 255-screen layout, underground tunnel screen flips, scorpions, cobras, crocodiles, quicksand, and sound.
- **Assets and credits:** All art is original canvas drawing (jungle canopy, trees, ground, pits, water, vines, logs, treasures, explorer, temple gate, particles).
- **What I learned:** A vine works as a committed jump with a fixed arc, and fixed checkpoint anchors turn failure into a short rhythm beat instead of a dead run.
- **Tuning:** World layout, physics, vines, logs, items, scoring, checkpoints, and timer live in `docs/pitfall-core.js`; rendering, HUD, input, log, effects, best score, and result card live in `docs/pitfall.js`.
