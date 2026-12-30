# Lock 'n' Chase, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/lock-n-chase-core.js`](../../docs/lock-n-chase-core.js), [`docs/lock-n-chase.js`](../../docs/lock-n-chase.js), and [`docs/lock-n-chase.html`](../../docs/lock-n-chase.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/lock-n-chase.html`](../../docs/lock-n-chase.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/lock-n-chase.html
  ```

- **Controls:** Move with the arrow keys or WASD. Press Space to seal all security doors. R starts a new game. On touch, hold the arrows and tap Seal doors.
- **Rules:** Collect every coin on the floor. Cops chase you with maze pathfinding. Sealing closes every security door for 2.6 seconds; cops cannot cross closed doors, but you can. A cop catch costs one of three lives and resets positions, while collected coins stay collected. Clear three procedurally braided mazes.
- **Scoring:** Each coin is worth 50. Clearing a floor adds 500 times the floor number. Finishing floor three adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-lock-n-chase-best`.
- **Not in v0.1:** The original arcade's exact mazes, roll-away treasure, multiple door switches, music, bonus items, and two-player mode. All three floors use the same generated maze rules with more coins, more cops, and slightly faster pursuit.
- **Assets and credits:** No external assets. The maze, walls, coins, doors, thief, cops, particles, and banners are drawn on a canvas. This is an original small interpretation of coin collection with temporary door states.
- **What I learned:** One button changes the maze for everyone: sealing is global and temporary, and it changes the paths cops can use without moving a wall. The coins set the route while the cops set the pace; the seal cooldown is the bridge between the two.
- **Tuning:** Maze generation, coin counts, cop counts and step times, seal duration and cooldown, lives, and scoring live in `docs/lock-n-chase-core.js`; canvas art, maze rendering, thief and cop sprites, HUD, touch pad, log, effects, best score, and result card live in `docs/lock-n-chase.js`.
