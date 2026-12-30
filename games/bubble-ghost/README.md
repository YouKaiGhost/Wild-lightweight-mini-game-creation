# Bubble Ghost, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/bubble-ghost-core.js`](../../docs/bubble-ghost-core.js), [`docs/bubble-ghost.js`](../../docs/bubble-ghost.js), and [`docs/bubble-ghost.html`](../../docs/bubble-ghost.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/bubble-ghost.html`](../../docs/bubble-ghost.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/bubble-ghost.html`.
- **Controls:** Arrow keys or WASD move the ghost; Space, X, C, or K blows a puff of air; R restarts. On touch, use the direction pad and tap Blow air.
- **Rules:** Guide one fragile bubble through three castle rooms with 3 lives. The ghost crosses obstacles freely at 185 units/s and blows puffs in its facing direction (0.32 s cooldown, speed 400, life 0.38 s, radius growing from 12); puffs push the bubble with a 210-unit impulse. The bubble drifts with drag 6/s, max speed 260, and bounces softly off the chamber walls. Touch the bubble to each room's key (400 points) to unlock the exit, then guide it into the open exit. Spikes/candle flames pop the bubble; fans push the bubble with steady currents. Popping costs a life, resets ghost and bubble to the room start with 1.2 s invulnerability, and keeps collected keys. Each room clear gives 400 points; escaping room 3 adds 1,000 plus 300 per remaining life. Best score is stored under `wlmg-bubble-ghost-best`.
- **Not in v0.1:** The original's larger castle, moving platforms, extra hazard types, and sound.
- **Assets and credits:** All original canvas art (moonlit stone chambers, banners, ghost, iridescent bubble, puffs, candles, spikes, fans, key, exit door).
- **What I learned:** Removing direct control from the bubble turns every movement into positioning the ghost first, and the coasting distance of each puff is what makes hazards a real spatial puzzle.
- **Tuning:** Room layouts, ghost/bubble physics, hazards, fans, scoring, lives, and events live in `docs/bubble-ghost-core.js`; rendering, HUD, input, log, effects, best score, and result card live in `docs/bubble-ghost.js`.
