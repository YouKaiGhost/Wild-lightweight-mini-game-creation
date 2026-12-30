# Pac-Man, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/pacman-core.js`](../../docs/pacman-core.js), [`docs/pacman.js`](../../docs/pacman.js), and [`docs/pacman.html`](../../docs/pacman.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/pacman.html`](../../docs/pacman.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/pacman.html
  ```

- **Controls:** Arrow keys or WASD move. Space or Enter starts with the current leftward direction. P pauses or resumes. R starts a new game. On touch, use the on-screen pad or swipe on the board.
- **Settings:** The control mode switches between **To wall** (hold a direction and keep moving until a wall) and **One tile** (one press moves exactly one tile). The ghost count can be set from 0 to 7; changing it starts a new game. Both settings are saved in `localStorage` under `wlmg-pacman-settings`.
- **Rules:** Eat every pellet to clear the level. Up to seven ghosts chase with different target rules. A power pellet turns them blue for seven seconds; each ghost eaten in that window is worth 200, 400, 800, then 1600 points. A normal ghost collision costs one of three lives. Clearing a level resets the maze and keeps the score.
- **Ghosts:** Red targets the player, pink targets a tile ahead, cyan targets a flank, and orange chases when close or heads for a corner when far away. Three optional extra ghosts add a flank, an ambush, and a far-ahead target. Ghosts choose the legal direction that gets closest to their target, avoid reversing when another exit exists, and move randomly while frightened.
- **Not in v0.1:** Fruit bonuses, tunnels/wrap-around edges, ghost-house release timing, attract mode, sound, difficulty levels, and online leaderboards.
- **Assets and credits:** None. The maze, pellets, Pac-Man, ghosts, and effects are drawn on a canvas.
- **What I learned:** A grid maze becomes manageable when movement is a tile-to-tile state with a progress value. Every entity chooses a direction only at a tile centre, while rendering interpolates between centres. That makes walls, reversals, and collisions testable without a physics engine. Different ghost targets are more interesting than different speeds.
- **On the bench:** Future directions are a seeded random-maze survival mode, personalised ghosts with names/colours/speeds/target rules, and a small ghost design tool with a sandbox and JSON import/export. These are design ideas, not promises.
- **Tuning:** Maze layout, movement, pellets, power timer, ghost targets, lives, respawn timing, and level reset live in `docs/pacman-core.js`; rendering, input, settings, pause, score, best score, and overlays live in `docs/pacman.js`.
