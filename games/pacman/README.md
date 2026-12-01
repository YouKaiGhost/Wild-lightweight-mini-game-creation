# Pac-Man, but small

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/pacman-core.js`](../../docs/pacman-core.js), [`docs/pacman.js`](../../docs/pacman.js), and [`docs/pacman.html`](../../docs/pacman.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/pacman.html`](../../docs/pacman.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/pacman.html
  ```

- **Controls:** Arrow keys or WASD move. Space or Enter starts with the current leftward direction. R starts a new game. On touch, use the on-screen pad or swipe on the board.
- **Rules:** Eat every pellet to clear the level. Four ghosts chase with different target rules. A power pellet turns them blue for seven seconds; each ghost eaten in that window is worth 200, 400, 800, then 1600 points. A normal ghost collision costs one of three lives. Clearing a level resets the maze and keeps the score.
- **Ghosts:** Red targets the player, pink targets a tile ahead, cyan targets a flank, and orange chases when close or heads for a corner when far away. Ghosts choose the legal direction that gets closest to their target, avoid reversing when another exit exists, and move randomly while frightened.
- **Not in v0.1:** Fruit bonuses, tunnels/wrap-around edges, ghost-house release timing, attract mode, sound, difficulty levels, and online leaderboards.
- **Assets and credits:** None. The maze, pellets, Pac-Man, ghosts, and effects are drawn on a canvas.
- **What I learned:** A grid maze becomes manageable when movement is a tile-to-tile state with a progress value. Every entity chooses a direction only at a tile centre, while rendering interpolates between centres. That makes walls, reversals, and collisions testable without a physics engine. The four ghost targets are more interesting than four different speeds.
- **Tuning:** Maze layout, movement, pellets, power timer, ghost targets, lives, respawn timing, and level reset live in `docs/pacman-core.js`; rendering, input, score, best score, and overlays live in `docs/pacman.js`.
