# Mr. Do!, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/mr-do-core.js`](../../docs/mr-do-core.js), [`docs/mr-do.js`](../../docs/mr-do.js), and [`docs/mr-do.html`](../../docs/mr-do.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/mr-do.html`](../../docs/mr-do.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/mr-do.html
  ```

- **Controls:** Move and dig with the arrow keys or WASD. On touch, hold a direction on the on-screen pad. R starts a new game.
- **Rules:** The dig site is a 10 by 8 grid of dirt with one pre-dug horizontal tunnel on row 4. Moving into a dirt cell digs it at the slower dig speed and turns it into an open tunnel; moving through open tunnels is faster. Cherries are hidden in dirt cells and are collected when dug; collect every cherry to clear the site. Apples sit in dirt cells and block that cell while sitting. Digging the cell directly beneath an apple removes its support: the apple's own cell becomes tunnel, and the apple falls straight down through open tunnel cells until the cell below is dirt or it reaches the bottom row, squashing any bad guy it touches for 500 points. Bad guys only travel through tunnels, chase via a breadth-first shortest path from their cell to Mr. Do, and can use every tunnel he digs. Touching a bad guy costs a life, resets Mr. Do and the bad guys to their starts, keeps dug tunnels and collected cherries, and grants a short invulnerability window. Three dig sites add more cherries, apples, faster bad guys, and a slower dig speed.
- **Scoring:** Each cherry is worth 100 times the dig site number, each apple squash is 500, clearing a site adds 500 times the site number, and finishing the third site adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-mr-do-best`.
- **Not in v0.1:** The original arcade's exact screen layouts, bonus center item, letter collection, pushing apples horizontally, different enemy types, music, and two-player mode. All three dig sites reuse the same 10 by 8 grid with different apple and cherry placements and faster bad guys.
- **Assets and credits:** No external assets. The tunnel grid and textured dirt, cherries, sitting/falling/landed apples, Mr. Do, red bad guys, particles, and banners are drawn on a canvas. This is an original small interpretation of digging tunnels for cherries while dropping apples on pursuers through the same tunnel network.
- **What I learned:** Tunnels are shared highways: dirt slows Mr. Do down and keeps bad guys out, while every cell dug becomes a fast tunnel they can use too, so opening a path to a cherry also opens a path toward the player. Apples turn digging into a trap: they sit on soil cells the player tunnels under, and dropping one squashes bad guys in that column, so the safest route is often the one that removes support beneath an apple first.
- **Tuning:** Grid dimensions, site layouts, enemy counts and speeds, dig speeds, apple fall speed, collision radius, invulnerability, scoring, and lives live in `docs/mr-do-core.js`; canvas art, dirt and tunnel rendering, characters, HUD, touch pad, log, effects, best score, and result card live in `docs/mr-do.js`.
