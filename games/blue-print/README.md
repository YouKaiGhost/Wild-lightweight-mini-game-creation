# Blue Print, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/blue-print-core.js`](../../docs/blue-print-core.js), [`docs/blue-print.js`](../../docs/blue-print.js), and [`docs/blue-print.html`](../../docs/blue-print.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/blue-print.html`](../../docs/blue-print.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/blue-print.html
  ```

- **Controls:** Move with the arrow keys or WASD. Stand on the marked bench and press Space or Enter to assemble the bomb; the Assemble button does the same on touch. R starts a new game. On touch, hold the arrows to move and tap Assemble at the bench.
- **Rules:** Search the rooms of the house for every glowing machine part. When all parts in the house are collected, return to the bench in the center-bottom room where you started and press Space/Assemble to build the bomb. Assembling the bomb opens the front door exit at the bottom right; reach it to clear the house. A monster starts in the top-center room and chases you through the rooms using a shortest path on the house grid. Touching it costs one of three lives and resets you to the bench and the monster to its start. Collected parts and the assembled bomb stay with you. Clear three houses.
- **Scoring:** A machine part is worth 100, and assembling the bomb is worth 250. Clearing a house adds 500 times the house number. Finishing the third adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-blue-print-best`.
- **Not in v0.1:** The original arcade's exact house layouts, monster behavior, component types, music, and alternating two-player mode. All three houses use the same blueprint floor plan with more parts and a faster monster.
- **Assets and credits:** No external assets. The blueprint grid, house walls, rooms, bench, exit, parts, inventor, monster, particles, and banners are drawn on a canvas. This is an original small interpretation of searching a house for parts, assembling a bomb, and escaping a chasing monster.
- **What I learned:** The bench makes the route a loop: parts pull the player away from the starting room, but the bench pulls them back, so the house is not finished when the last part is found. The exit is a third objective: finding parts, assembling the bomb, and reaching the door are three separate steps in the same small house, and each step changes why the player crosses the rooms.
- **Tuning:** House layout, part counts and spots, monster speed and pathfinding, step timing, lives, and scoring live in `docs/blue-print-core.js`; canvas art, house and character rendering, HUD, touch controls, log, effects, best score, and result card live in `docs/blue-print.js`.
