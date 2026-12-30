# Octopus, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/octopus-game-and-watch-core.js`](../../docs/octopus-game-and-watch-core.js), [`docs/octopus-game-and-watch.js`](../../docs/octopus-game-and-watch.js), and [`docs/octopus-game-and-watch.html`](../../docs/octopus-game-and-watch.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/octopus-game-and-watch.html`](../../docs/octopus-game-and-watch.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/octopus-game-and-watch.html`.
- **Controls:** Arrow keys or WASD swim in four directions; R restarts. On touch, hold the four on-screen direction buttons.
- **Rules:** Swim at 215 px/s inside x 70–650, y 142–562. Touch the chest at (360, 538) within 59 px to take a pearl; the chest holds three at a time with a 0.55 s pickup cooldown, and you can carry at most 3. Reach the surface band at y ≤ 162 with pearls to bank them for 100 points each. Three octopus tentacles (250 px long, 14 px half-thickness) sweep horizontally at y = 214, 332, and 456 around a moving center; touching one costs a life, drops every carried pearl, resets you to (120, 160), and grants 1.6 s invulnerability. You have 3 lives; tentacles speed up slightly after each bank (base 1.15 + 0.035 per banked pearl, capped at 2.35). There is no timer: salvage continues until all lives are lost. The best score is stored under `wlmg-octopus-best`.
- **Not in v0.1:** The original's LCD segments, three-zone octopus layout, Game A/Game B alarm modes, and beeps.
- **Assets and credits:** All original canvas art (wavy surface, light shafts, bubbles, seabed rocks/seaweed, glowing pearl chest, purple octopus with three wavy sucker-lined tentacles, yellow-suited diver with mask/tank/pearls, particles, popups, and banners).
- **What I learned:** Making carried pearls count only at the surface turns a three-pearl load into a real gamble, while sinusoidal tentacle sweeps make safe crossing windows that tighten as the score rises.
- **Tuning:** Bounds, speeds, chest/pickup/capacity, tentacle geometry/motion, scoring, lives, and logs live in `docs/octopus-game-and-watch-core.js`; scene/diver/octopus rendering, HUD, input, effects, best score, and result card live in `docs/octopus-game-and-watch.js`.
