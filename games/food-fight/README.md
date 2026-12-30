# Food Fight, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/food-fight-core.js`](../../docs/food-fight-core.js), [`docs/food-fight.js`](../../docs/food-fight.js), and [`docs/food-fight.html`](../../docs/food-fight.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/food-fight.html`](../../docs/food-fight.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/food-fight.html
  ```

- **Controls:** Move with the arrow keys or WASD. Press Space to throw in the direction you last moved. R starts a new game. On touch, hold the arrows and tap Throw.
- **Rules:** Stand near the top buffet to refill food, up to three. Each thrown food knocks out one chef. Chefs chase you; touching one costs a life and sends Charley and the remaining chefs back to their starting spots. When every chef is down, the ice cream cone appears with a melt timer; reach it before it expires. A melted cone costs a life and resets the floor. Clear three floors.
- **Scoring:** A chef knockout is worth 250. Clearing a floor adds 500 times the floor number plus 50 points per remaining melt second. Finishing floor three adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-food-fight-best`.
- **Not in v0.1:** The original restaurant table layouts, chef-specific personalities, food types, music, bonus items, and two-player mode. All three floors use the same open diner with more chefs and faster chases.
- **Assets and credits:** No external assets. The diner wall, jukebox, booth, checker floor, buffet trays, food, chefs, Charley, ice cream cone, particles, and banners are drawn on a canvas. This is an original small interpretation of throwing food at chefs and racing for the ice cream.
- **What I learned:** Aim is your last movement: there is no separate aim stick, so kiting a chef and lining up a throw are the same motion. The cone also turns cleanup into a sprint: once the last chef falls, the same floor becomes a short melt-timer race.
- **Tuning:** Floor chef counts and speeds, cone positions and melt times, player and projectile speeds, pickup and throw cooldowns, lives, and scoring live in `docs/food-fight-core.js`; canvas art, diner scene, food and cone art, HUD, touch controls, log, effects, best score, and result card live in `docs/food-fight.js`.
