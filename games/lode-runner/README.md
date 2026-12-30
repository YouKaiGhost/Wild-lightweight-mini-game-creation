# Lode Runner, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/lode-runner-core.js`](../../docs/lode-runner-core.js), [`docs/lode-runner.js`](../../docs/lode-runner.js), and [`docs/lode-runner.html`](../../docs/lode-runner.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/lode-runner.html`](../../docs/lode-runner.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/lode-runner.html
  ```

- **Controls:** Arrow keys or WASD move one tile. Q digs left; E digs right. R starts a new game. On touch, use the movement pad and the two dig buttons.
- **Rules:** Collect every gold, then reach the exit. Ladders and ropes are the only vertical connections; walls block movement. The guard moves one step after every other player action and follows the shortest path using the same movement rules. A guard touch costs a life and resets both characters; collected gold stays collected.
- **Digging:** Adjacent brick walls can be dug into holes. The player can cross a hole; the guard cannot. Holes refill after a few turns unless the player is standing in one. This is the main way to cut off the guard.
- **Scoring:** Gold is worth 50 and clearing a level adds 100. The best score is stored in `localStorage` under `wlmg-lode-runner-best`.
- **Scope note:** This is a turn-based interpretation of Lode Runner. It drops real-time gravity and jumping to keep the level and guard readable on a small grid. Ladders, ropes, gold, an exit, a guard, and temporary holes are kept.
- **Not in v0.1:** Real-time platforming, multiple guards, falling, level editor, and online leaderboards.
- **Assets and credits:** No assets from the original game. Inspired by Brøderbund's Lode Runner; the tiles, runner, guard, gold, ladders, and exit here are drawn on a canvas.
- **What I learned:** A turn-based reading of a platform game is mostly a pathfinding problem. The guard's BFS and the player's legal moves share the same ladder rules; digging changes the graph for only a few turns, which makes every hole a temporary edge.
- **Tuning:** Level maps, movement, guard BFS, holes, gold, scoring, and win/loss live in `docs/lode-runner-core.js`; drawing, keyboard/touch input, best score, HUD, and overlays live in `docs/lode-runner.js`.
