# Keystone Kapers, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/keystone-kapers-core.js`](../../docs/keystone-kapers-core.js), [`docs/keystone-kapers.js`](../../docs/keystone-kapers.js), and [`docs/keystone-kapers.html`](../../docs/keystone-kapers.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/keystone-kapers.html`](../../docs/keystone-kapers.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/keystone-kapers.html
  ```

- **Controls:** Move with Left/Right or A/D. Stand near one of the two escalators and press Up/Down or W/S to change floors; the on-screen Up/Down buttons do the same on touch. R starts a new game. On touch, hold left/right and tap up/down at an escalator.
- **Rules:** Four department-store floors are connected by escalators at the left and right. Chase the robber and touch him on the same floor to catch him and clear the store. The robber patrols a floor, heads for the nearest escalator when his patrol timer runs low, and climbs up one floor at a time (then back down from the top floor). Toys, balls, boxes, and shopping carts move back and forth on fixed floors; touching one costs a life and resets you to the bottom center, the robber to his start, and the store timer and obstacles to their starting positions, with a short invulnerability window. Letting the timer reach zero costs a life in the same way. Clear three stores; the robber gets faster, patrols for shorter periods, the timer gets shorter, and more obstacles appear.
- **Scoring:** Catching the robber adds 500 times the store number plus 10 points per whole second left on the timer. Finishing the third store adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-keystone-kapers-best`.
- **Not in v0.1:** The original arcade's exact store layouts, roof escape, shopping-cart physics, hidden items, music, and two-player mode. All three stores reuse the same four-floor, two-escalator store with a faster robber and more obstacles.
- **Assets and credits:** No external assets. The department-store wall, shelves, floors, escalators, officer, robber, toy obstacles, particles, and banners are drawn on a canvas. This is an original small interpretation of chasing a robber across department-store floors using escalators while dodging toy obstacles against a timer.
- **What I learned:** Escalators turn floors into a chase graph: the store is only four lanes, but the two escalators make the robber change floors whenever he reaches one, so catching him is about cutting off the next climb rather than raw speed. The timer gives the chase a deadline: without the countdown the safest move would be to wait at the bottom, but the timer forces the player to commit to a floor and makes every miss cost a life when the robber slips away.
- **Tuning:** Floor layout, escalator positions, robber speed and patrol timers, chase timer, obstacle lists and speeds, lives, and scoring live in `docs/keystone-kapers-core.js`; canvas art, store and character rendering, HUD, touch controls, log, effects, best score, and result card live in `docs/keystone-kapers.js`.
