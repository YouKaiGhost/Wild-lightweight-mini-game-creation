# Tutankham, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/tutankham-core.js`](../../docs/tutankham-core.js), [`docs/tutankham.js`](../../docs/tutankham.js), and [`docs/tutankham.html`](../../docs/tutankham.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/tutankham.html`](../../docs/tutankham.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/tutankham.html
  ```

- **Controls:** Move with Arrows or WASD. Your last direction is your aim. Hold Space to fire. R starts a new game. On touch, hold a direction to move or aim, and hold Fire.
- **Rules:** Strip each chamber of three keys and three treasures. When the room is empty of loot, the sealed door opens; reach the exit at the top to escape. Mummies chase you, and contact costs a life. You can shoot them for points; they return after a short delay. Three chambers with more pursuers. Three lives.
- **Scoring:** A key is worth 50, a treasure 250, and a mummy 100. Clearing a chamber adds 500 times the chamber number. Finishing all three adds 1,500 plus 300 per remaining life. The best final score is stored in `localStorage` under `wlmg-tutankham-best`.
- **Not in v0.1:** The original multi-screen tomb, different enemies and treasures, the flashlight mechanic, music, two-player mode, and online scores. All three chambers reuse the same maze with more pursuers.
- **Assets and credits:** No external assets. The stone maze, door, exit, explorer, keys, treasures, mummies, beams, particles, and banners are drawn on a canvas. This is an original small interpretation of the key-and-treasure tomb raid.
- **What I learned:** The tomb is a checklist. Keys and treasures turn exploration into a list of small destinations, and the door is not a wall; it is the final item on the list. The other lesson is that doors change the shape of the maze: one sealed door can turn a room you have already seen into the most important route in the level.
- **Tuning:** Maze layout, item placement, enemy count and speed, door rules, lives, and scoring live in `docs/tutankham-core.js`; canvas art, HUD, touch pad, log, effects, best score, and result card live in `docs/tutankham.js`.
