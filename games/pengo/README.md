# Pengo, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/pengo-core.js`](../../docs/pengo-core.js), [`docs/pengo.js`](../../docs/pengo.js), and [`docs/pengo.html`](../../docs/pengo.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/pengo.html`](../../docs/pengo.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/pengo.html
  ```

- **Controls:** Move with Arrows or WASD. Walk into an ice block to push it. R starts a new game. On touch, hold the direction pad; moving into a block pushes it.
- **Rules:** Clear three rounds of a frozen grid maze. Pushing a block slides it until it hits a wall or another block; every Sno-Bee in its path is crushed. The glowing diamond block is worth extra points. Three lives; a Sno-Bee touch costs one life and resets the Sno-Bees. Clear every Sno-Bee to finish a round.
- **Scoring:** A crushed Sno-Bee is worth 200 and the diamond block 500. Clearing a round adds 400 times the round number. Finishing all three rounds adds 1,000 plus 300 per remaining life. The best final score is stored in `localStorage` under `wlmg-pengo-best`.
- **Not in v0.1:** Bonus rounds, hatching eggs, extra enemy types, music, two-player mode, and online scores. The three rounds share one maze layout; later rounds add Sno-Bees and speed.
- **Assets and credits:** No external assets. The ice walls, blocks, diamond, Pengo, Sno-Bees, particles, and banners are drawn on a canvas. This is an original small interpretation of the push-the-ice maze.
- **What I learned:** A push is a whole plan. The block travels farther than the penguin, so the best move clears a lane and still leaves an escape. The maze is also the ammunition: every block is both a wall and a projectile, and moving one changes the board for both sides.
- **Tuning:** Grid size, block layout, diamond spot, spawn points, speeds, lives, and scoring live in `docs/pengo-core.js`; maze art, HUD, touch pad, log, effects, best score, and result card live in `docs/pengo.js`.
