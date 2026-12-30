# Arabian, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/arabian-core.js`](../../docs/arabian-core.js), [`docs/arabian.js`](../../docs/arabian.js), and [`docs/arabian.html`](../../docs/arabian.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/arabian.html`](../../docs/arabian.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/arabian.html
  ```

- **Controls:** Move with Arrows or WASD. Step onto a ladder and hold up or down to climb. Space kicks. R starts a new game. On touch, hold a direction to move or climb, and tap Kick.
- **Rules:** Collect every oil lamp in the palace. The door on the top floor opens when the last lamp is taken; reach it to clear the palace. Falcons fly across the tower in sine waves, and contact costs a life. Kicking a falcon in front of you destroys it. Three palaces with more lamps and falcons. Three lives.
- **Scoring:** A lamp is worth 100 and a kicked falcon 150. Clearing a palace adds 500 times the palace number. Finishing all three adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-arabian-best`.
- **Not in v0.1:** The original multi-screen rescue, rolling pots, bonus items, the princess, music, two-player mode, and online scores. All three palaces reuse the same ladder tower with more lamps and faster falcons.
- **Assets and credits:** No external assets. The palace arches, platform slabs, ladders, lamps, prince, falcons, door, particles, and banners are drawn on a canvas. This is an original small interpretation of the climb-the-tower lamp collector.
- **What I learned:** A ladder is a route. The tower is not one path upward; it is a zigzag of ladders, so choosing the next floor also chooses the next lamp and turns climbing into a small route problem. The other lesson is that the door is the last lamp: collecting the final lamp opens the exit, so the exit is not a separate level but the reward for finishing the checklist, and the climb back up is the victory lap.
- **Tuning:** Tower layout, ladders, lamp sets, falcon counts and speed, lives, and scoring live in `docs/arabian-core.js`; canvas art, HUD, touch pad, log, effects, best score, and result card live in `docs/arabian.js`.
