# Pepper II, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/pepper-ii-core.js`](../../docs/pepper-ii-core.js), [`docs/pepper-ii.js`](../../docs/pepper-ii.js), and [`docs/pepper-ii.html`](../../docs/pepper-ii.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/pepper-ii.html`](../../docs/pepper-ii.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/pepper-ii.html
  ```

- **Controls:** Move with Arrows or WASD. On a glowing shaft, press Down to drop to the lower floor or Up to climb back. Hold Space to fire. R starts a new game. On touch, use the direction pad and Fire.
- **Rules:** Two stacked mazes share three shafts. Collect all six peppers across both floors. Swarms spawn from hatches and chase you on their own floor. When the last pepper is gone, the exit hatch opens on the upper floor. Clear three stages. Three lives.
- **Scoring:** A pepper is worth 100 and a swarm 150. Clearing a stage adds 400 times the stage number. Finishing all three adds 1,800 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-pepper-ii-best`.
- **Not in v0.1:** The original full maze, bonus items, different enemy types, music, two-player mode, and online scores. All three stages reuse the same two-floor layout with more and faster swarms.
- **Assets and credits:** No external assets. The two-floor stone maze, shafts, hatches, peppers, exit, raider, swarms, shots, particles, and banners are drawn on a canvas. This is an original small interpretation of the two-floor maze raid.
- **What I learned:** A shaft is a one-way thought. The holes turn a flat maze into two connected rooms; dropping down is easy, but remembering which shaft climbs back is the routing problem, and that is where the swarm catches you. The other lesson is that the last pepper is the exit: clearing the checklist opens the hatch, so the finale is a route back through both floors rather than a separate boss, and the maze itself becomes the last enemy.
- **Tuning:** Maze layout, shaft columns, pepper positions, swarm counts and speed, lives, and scoring live in `docs/pepper-ii-core.js`; canvas art, HUD, touch pad, log, effects, best score, and result card live in `docs/pepper-ii.js`.
