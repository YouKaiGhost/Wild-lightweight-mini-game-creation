# Klax, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/klax-core.js`](../../docs/klax-core.js), [`docs/klax.js`](../../docs/klax.js), and [`docs/klax.html`](../../docs/klax.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/klax.html`](../../docs/klax.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/klax.html
  ```

- **Controls:** Left/Right or A/D move the paddle. Space or Enter throws the front held tile into the column above the paddle. R starts a new game. On touch, use ◀, Throw, and ▶. Park the paddle under the right-hand chute to catch a falling tile.
- **Rules:** The rack is 5×5 and the paddle holds up to 5 tiles. Tiles are thrown onto the rack and stack from the bottom. Lines of 3 or more same-colored tiles clear horizontally, vertically, or diagonally; tiles above fall down and can start cascades. Each wave asks for a number of lines in a rotating direction: any, horizontal, vertical, then diagonal. A wave clear empties the rack and resets misses. Three missed tiles or a completely full rack ends the run.
- **Scoring:** Cleared lines score by length and cascade; each wave adds a bonus. The best final score is stored in `localStorage` under `wlmg-klax-best`.
- **Not in v0.1:** Diagonal throws, wild tiles, multiple chutes, wave intermissions, sound, and online scores.
- **Assets and credits:** No external assets. The rack, chute, paddle, tiles, symbols, particles, and banners are drawn on a canvas. This is an original small interpretation of the catch-and-line puzzle.
- **What I learned:** The held tiles are a queue, so catching decisions become placement order. A line is any three same-colored tiles in a straight shape, which makes the same tile useful in more than one direction.
- **Tuning:** Rack size, color count, queue capacity, miss limit, goal rotation, fall speed, spawn delay, and scoring live in `docs/klax-core.js`; canvas art, HUD, queue tray, touch controls, effects, best score, and overlays live in `docs/klax.js`.
