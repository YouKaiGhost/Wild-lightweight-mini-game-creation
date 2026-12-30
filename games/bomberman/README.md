# Bomberman, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/bomberman-core.js`](../../docs/bomberman-core.js), [`docs/bomberman.js`](../../docs/bomberman.js), and [`docs/bomberman.html`](../../docs/bomberman.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/bomberman.html`](../../docs/bomberman.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/bomberman.html
  ```

- **Controls:** Arrow keys or WASD move one cell. Space drops a bomb. R starts a new game. On touch, use the movement pad and Drop bomb.
- **Rules:** Clear three waves of enemies. Bombs have a short fuse and explode in a cross with a range of two. Flames stop at steel walls, break one brick, and trigger other bombs. Touching an enemy or a flame costs a life and resets the player; bricks and defeated enemies stay gone.
- **Scoring:** Bricks are worth 10, enemies 100, and clearing a wave adds 100. The best score is stored in `localStorage` under `wlmg-bomber-best`.
- **Not in v0.1:** Power-ups, multiple bomb types, destructible steel, moving walls, sound, and online leaderboards.
- **Assets and credits:** No assets from the original game. Inspired by Hudson Soft's Bomberman; the arena, bombs, flames, player, and enemies here are drawn on a canvas.
- **What I learned:** A bomb is both a wall and a delayed opening. Explosion chains are a small graph search: walk each direction, stop on steel, remove one brick, and recurse into any bomb hit. The player's plan is the escape route, not the damage number.
- **Tuning:** Arena map, enemy starts, bomb timing, range, movement, chain explosions, lives, and scoring live in `docs/bomberman-core.js`; drawing, keyboard/touch input, best score, HUD, and overlays live in `docs/bomberman.js`.
