# Bagman, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/bagman-core.js`](../../docs/bagman-core.js), [`docs/bagman.js`](../../docs/bagman.js), and [`docs/bagman.html`](../../docs/bagman.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/bagman.html`](../../docs/bagman.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/bagman.html
  ```

- **Controls:** Move and climb with Arrows or WASD. Step onto a money bag to carry it, and step onto the exit hatch at the top to deliver it. R starts a new game. On touch, hold the direction pad.
- **Rules:** Carry one bag at a time; carrying makes every step slower. Climb the ladders to reach the exit at the top. Guards chase you; a hit costs a life and drops the carried bag where you stood. Deliver every bag on three stages. Three lives.
- **Scoring:** A delivered bag is worth 250. Clearing a stage adds 400 times the stage number. Finishing all three adds 1,800 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-bagman-best`.
- **Not in v0.1:** The original elevator, pickaxes, bonus items, different guard types, music, two-player mode, and online scores. All three stages reuse the same ladder tower with more bags and faster guards.
- **Assets and credits:** No external assets. The mine backdrop, wooden platforms, ladders, exit hatch, money bags, thief, guards, particles, and banners are drawn on a canvas. This is an original small interpretation of the ladder-hauling heist.
- **What I learned:** One bag changes the pace. Carrying slows every step and forbids picking up the next bag, so a single rule turns a room full of pickups into a sequence of trips, and each trip is a route. The other lesson is that a hit only costs a bag: the bag drops where you stood, so a mistake is not erased; it becomes a new objective, and the chase and the loot share the same floor.
- **Tuning:** Ladder tower layout, bag positions, guard counts and speed, carry slowdown, lives, and scoring live in `docs/bagman-core.js`; canvas art, HUD, touch pad, log, effects, best score, and result card live in `docs/bagman.js`.
