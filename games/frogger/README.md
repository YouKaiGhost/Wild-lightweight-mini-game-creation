# Frogger, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/frogger-core.js`](../../docs/frogger-core.js), [`docs/frogger.js`](../../docs/frogger.js), and [`docs/frogger.html`](../../docs/frogger.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/frogger.html`](../../docs/frogger.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/frogger.html
  ```

- **Controls:** Arrow keys or WASD hop one square. R starts a new game. On touch, use the hop pad.
- **Rules:** Cross five water lanes on moving logs, rest on the median, cross five road lanes while avoiding cars, and reach one of the three homes. Water without a log and touching a car cost a life. Fill all three homes to clear the level; clear three levels to finish. Three lives.
- **Scoring:** Moving upward into new territory is worth 10, each home is worth 50, and clearing a level adds 100. The best score is stored in `localStorage` under `wlmg-frogger-best`.
- **Not in v0.1:** Turtles, diving logs, alligators, a timer, and online leaderboards.
- **Assets and credits:** No assets from the original game. Inspired by Konami's Frogger; the frog, logs, cars, river, road, and homes here are drawn on a canvas.
- **What I learned:** The frog can stay on a discrete hop grid while a log moves continuously underneath it. Adding the log velocity to the player is the one trick that makes the water lanes feel different from the road lanes.
- **Tuning:** Lane speeds, directions, log and car sizes, level speed scaling, homes, lives, scoring, and collisions live in `docs/frogger-core.js`; drawing, keyboard/touch input, best score, HUD, and overlays live in `docs/frogger.js`.
