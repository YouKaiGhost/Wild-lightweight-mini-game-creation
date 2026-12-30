# Chip's Challenge, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/chips-core.js`](../../docs/chips-core.js), [`docs/chips.js`](../../docs/chips.js), and [`docs/chips.html`](../../docs/chips.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/chips.html`](../../docs/chips.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/chips.html
  ```

- **Controls:** Arrow keys or WASD move one tile. R starts a new game. On touch, use the direction pad; holding a direction repeats the move.
- **Rules:** Collect every chip in the level, then step on the exit. Chips disappear when you walk onto them. Colored keys go into a small inventory; walking into a matching door spends one key and turns the door into floor. Water and fire cost a life and restart the current level. The score is rolled back to the start of that level on a death. Three lives, three levels.
- **Scoring:** Each chip and key is 10 points, and clearing a level adds 100. The best score is stored in `localStorage` under `wlmg-chips-best`.
- **Not in v0.1:** Boots, blocks, monsters, teleports, ice, a level editor, and online leaderboards.
- **Assets and credits:** No assets from the original game. Inspired by Chip's Challenge (Chuck Sommerville / Epyx); the tiles, keys, doors, hazards, Chip, and exit here are drawn on a canvas.
- **What I learned:** Keys are consumables, not permanent powers: spending one and turning the door into floor keeps the movement rules small. Hazards are easiest to understand as a restart button, with the level reloaded and the score rolled back.
- **Tuning:** Level maps, chip counts, key/door behavior, lives, scoring, and hazard resets live in `docs/chips-core.js`; canvas art, movement input, key inventory, best score, notices, HUD, and overlays live in `docs/chips.js`.
