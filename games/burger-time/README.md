# BurgerTime, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/burger-time-core.js`](../../docs/burger-time-core.js), [`docs/burger-time.js`](../../docs/burger-time.js), and [`docs/burger-time.html`](../../docs/burger-time.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/burger-time.html`](../../docs/burger-time.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/burger-time.html
  ```

- **Controls:** Move with Arrows or WASD. Press Space or the Pepper button to spray. R starts a new game. On touch, hold the direction pad to move, then tap Pepper when an enemy is close.
- **Rules:** Climb the kitchen and walk over an ingredient to drop it to the next platform. Repeat until all four ingredients land on the plate, then clear three kitchens. Hot dogs, pickles, and eggs chase the chef through the same ladders. A dropped ingredient squashes enemies underneath it. Pepper stuns enemies in a short line for a few seconds. Three lives, and a short invulnerability window after a hit.
- **Scoring:** A drop is worth 100 points, a plate landing is worth 300, and each enemy caught under an ingredient is worth 150. Clearing a kitchen adds 500 times the level. Finishing all three kitchens adds 1,000 plus 200 per remaining life. The best final score is stored in `localStorage` under `wlmg-burger-time-best`.
- **Not in v0.1:** Extra kitchens, enemy respawns, bonus items, music, a level editor, and online scores. The three kitchens share one layout; later levels add enemies and speed.
- **Assets and credits:** No external assets. The kitchen, platforms, ladders, chef, ingredients, enemies, pepper spray, particles, and banners are drawn on a canvas. This is an original small interpretation of the platform-maze burger chase.
- **What I learned:** A platform maze is a route puzzle before it is a chase. The ingredient only moves when the chef steps on it, so the path to the plate and the path away from enemies are the same path. Pepper works as a reset button, not a win button.
- **Tuning:** Board size, platform rows, ladder columns, ingredient routes, lives, pepper, stun time, movement speed, enemy speed, and scoring live in `docs/burger-time-core.js`; canvas art, HUD, touch pad, log, effects, best score, and result card live in `docs/burger-time.js`.
