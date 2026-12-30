# Rampage, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/rampage-core.js`](../../docs/rampage-core.js), [`docs/rampage.js`](../../docs/rampage.js), and [`docs/rampage.html`](../../docs/rampage.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/rampage.html`](../../docs/rampage.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/rampage.html
  ```

- **Controls:** Move with Arrows or WASD. On the ground, walk under a building and press Up to climb. Press Space to punch, or hold it to keep hitting. R starts a new game. On touch, hold a direction to move or climb, and hold Punch.
- **Rules:** Flatten three towers in each of three cities. Every punch damages the tower you are climbing; civilians in the windows heal you when grabbed. One health bar lasts across all three cities. Tanks fire from the street, helicopters drop bombs, and both can be smashed or swatted for points. If health reaches zero, the run ends. Clear all three towers to finish a city.
- **Scoring:** A punch is worth 100, a grabbed civilian 200 plus healing, a collapsed building 1,000, a tank or helicopter 300, and clearing a city 2,000. Finishing all three cities adds 1,000 plus 10 per point of remaining health. The best final score is stored in `localStorage` under `wlmg-rampage-best`.
- **Not in v0.1:** More cities, other monsters, civilian-eating animations, music, two-player mode, and online scores. The three cities share one building layout; later cities make the towers tougher.
- **Assets and credits:** No external assets. The skyline, towers, windows, civilians, monster, tanks, helicopters, bombs, shells, particles, and banners are drawn on a canvas. This is an original small interpretation of the building-smashing arcade loop.
- **What I learned:** One health bar changes the whole route. A civilian is not a bonus; it is the next punch. A building is also a clock: every hit turns a window into rubble, and the army keeps counting while the tower falls.
- **Tuning:** City count, tower health, floor layout, civilian cells, speeds, damage, health, and scoring live in `docs/rampage-core.js`; city art, HUD, touch pad, log, effects, best score, and result card live in `docs/rampage.js`.
