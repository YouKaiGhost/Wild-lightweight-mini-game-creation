# Mikie, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/mikie-core.js`](../../docs/mikie-core.js), [`docs/mikie.js`](../../docs/mikie.js), and [`docs/mikie.html`](../../docs/mikie.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/mikie.html`](../../docs/mikie.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/mikie.html
  ```

- **Controls:** Move with the arrow keys or WASD. R starts a new game. On touch, hold the on-screen arrow pad to move.
- **Rules:** Collect every heart in the room to open the top door. Each heart gives one energy point (up to three). With energy, touching a teacher or rival bumps them for points and a short stun; without energy, a touch costs one of three lives and resets Mikie to the start of the room. Reach the open door to clear the period. Three periods: classroom, hallway, and rooftop.
- **Scoring:** A heart is worth 100 and a bump is worth 250. Clearing a period adds 500 times the period number. Finishing the third period adds 2,000 plus 250 per remaining life and 100 per banked energy. The best final score is stored in `localStorage` under `wlmg-mikie-best`.
- **Not in v0.1:** The original room-by-room school map, blackboard writing, different weapons, music, bonus items, and two-player mode. All three periods use the same open-floor chase and heart-to-door loop with faster pursuers and more hearts.
- **Assets and credits:** No external assets. The classrooms, lockers, rooftop pipes, door, hearts, desks-free floor patterns, Mikie, teachers, rivals, particles, and banners are drawn on a canvas. This is an original small interpretation of collecting hearts to bump bullies and reach the exit.
- **What I learned:** Hearts turn danger into a choice: with energy, touching an enemy is no longer only a failure, and bumping spends that energy for points and breathing room. An open door also changes the route: the room is a collection lap until the last heart, then it becomes a race to the top door with everyone still chasing.
- **Tuning:** Stage layouts, heart counts, enemy counts and speeds, stun time, lives, and scoring live in `docs/mikie-core.js`; canvas art, themes, HUD, arrow pad, energy display, log, effects, best score, and result card live in `docs/mikie.js`.
