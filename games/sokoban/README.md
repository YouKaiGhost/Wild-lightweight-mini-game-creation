# Sokoban, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/sokoban-core.js`](../../docs/sokoban-core.js), [`docs/sokoban.js`](../../docs/sokoban.js), and [`docs/sokoban.html`](../../docs/sokoban.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/sokoban.html`](../../docs/sokoban.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/sokoban.html
  ```

- **Controls:** Arrow keys or WASD move and push. U undoes the last move. R resets the current level. [ / ] switch levels. On touch, use the pad or swipe on the board.
- **Rules:** Push every box onto a goal. You can only push one box at a time, and never into a wall or another box. Walking counts as a move; pushing a box also counts as a push.
- **Levels:** Seven hand-built levels. The best move count for each level is stored in `localStorage` under `wlmg-sokoban-best`.
- **Not in v0.1:** Level editor, generated levels, deadlock hints, move replay, sound, and online leaderboards.
- **Assets and credits:** None. The board, walls, goals, boxes, and player are CSS shapes.
- **What I learned:** Snapshotting the whole board before each move is cheap at this size and makes undo exact. Separating walls, goals, boxes, and the player also keeps the renderer simple: a cell is just a composition of state, not a character that has to be rewritten after every push.
- **Tuning:** Level maps, push rules, snapshots, undo, reset, and win detection live in `docs/sokoban-core.js`; board rendering, level navigation, best counts, input, and overlays live in `docs/sokoban.js`.
