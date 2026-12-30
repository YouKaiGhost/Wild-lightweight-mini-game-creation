# Space Panic, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/space-panic-core.js`](../../docs/space-panic-core.js), [`docs/space-panic.js`](../../docs/space-panic.js), and [`docs/space-panic.html`](../../docs/space-panic.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/space-panic.html`](../../docs/space-panic.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/space-panic.html
  ```

- **Controls:** Move with the arrow keys or WASD. Ladders connect all five floors. Press Space or Enter to dig a hole in the floor under you, or to fill the hole you are standing on; the Dig / Fill button does the same on touch. R starts a new game. On touch, hold the arrows to move and tap Dig / Fill.
- **Rules:** Aliens spawn on the upper floors and chase you down the ladders. On any floor above the bottom, dig a hole; an alien that walks into an open hole is trapped for 2.6 seconds. Stand on that hole and press Dig / Fill to drop the trapped alien and close the hole for 200 points. An empty hole closes by itself after 6 seconds, and an alien climbs back out when its trap timer runs out. Touching a walking alien costs one of three lives and sends you back to the bottom center with a short invulnerability window. The bottom floor cannot be dug. Drop every alien to clear the mine, across three mines.
- **Scoring:** Dropping an alien is worth 200. Clearing a mine adds 500 times the mine number. Finishing the third adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-space-panic-best`.
- **Not in v0.1:** The original arcade's exact layouts, oxygen timer, bonus items, music, and two-player mode. All three mines use the same five-floor, two-ladder mine with more aliens and faster alien steps.
- **Assets and credits:** No external assets. The cave, platforms, ladders, holes, aliens, astronaut, particles, and banners are drawn on a canvas. This is an original small interpretation of digging holes, luring aliens into them, and filling the holes to drop them.
- **What I learned:** A hole is a promise with a timer: digging does nothing until an alien walks over it, and a trapped alien will climb back out. Filling is the second half of digging: the trap only pays off when the player returns to close the hole, so the route is not finished when the alien falls.
- **Tuning:** Mine layouts, alien counts and step times, hole and trap timers, player step time, lives, and scoring live in `docs/space-panic-core.js`; canvas art, floor and hole rendering, HUD, touch controls, log, effects, best score, and result card live in `docs/space-panic.js`.
