# Loco-Motion, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/loco-motion-core.js`](../../docs/loco-motion-core.js), [`docs/loco-motion.js`](../../docs/loco-motion.js), and [`docs/loco-motion.html`](../../docs/loco-motion.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/loco-motion.html`](../../docs/loco-motion.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/loco-motion.html
  ```

- **Controls:** Press ArrowUp / W, ArrowDown / S, ArrowLeft / A, or ArrowRight / D to queue an outgoing direction for the next junction. On touch, tap a direction button before a junction. R starts a new game.
- **Rules:** The engine rolls automatically over a 5 by 4 node rail grid and cannot reverse. At each node it takes the queued direction if that exit exists and is not the reverse; otherwise it continues straight if possible, and if not, takes the first open turn. Waiting cars sit at nodes in same-colored pairs. Arriving with an empty engine picks up the car; arriving while carrying a car of the same color connects the pair for 500 times the stage number and frees the engine; arriving with a different color leaves the car waiting. Express trains roam the grid choosing a random non-reverse exit at each node. Touching one costs a life, resets the engine and express trains to their starts, returns a carried car to its node, and grants a short invulnerability window while keeping completed pairs. Connecting every pair clears the stage. Three stages increase pairs from 3 to 5, add a second express train on the last stage, and raise rival speed.
- **Scoring:** Each connected pair is worth 500 times the stage number, clearing a stage adds 500 times the stage number, and finishing the third stage adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-loco-motion-best`.
- **Not in v0.1:** The original arcade's exact track layouts, passenger destinations, timers, bonus items, music, and two-player mode. All three stages reuse the same 5 by 4 rail grid with fixed pair layouts and faster express trains.
- **Assets and credits:** No external assets. The rail yard background, railway tracks with sleepers and twin rails, junctions, colored wagons, player locomotive, express trains, smoke, particles, and banners are drawn on a canvas. This is an original small interpretation of switching tracks ahead of a moving engine and connecting matching rail cars.
- **What I learned:** Switches are buffered decisions: the engine never stops, so each direction press is a queued choice for the next junction, and planning one corner ahead is the skill while the fallback keeps you rolling. Carrying changes which node matters: picking up a car makes every other car of that color a target and the rest scenery, turning routing around a moving express train into a small scheduling problem.
- **Tuning:** Grid dimensions and spacing, engine and rival speeds, collision distance, invulnerability time, stage pair layouts and counts, rival counts, pair points, stage and win bonuses, and lives live in `docs/loco-motion-core.js`; canvas art, track and train rendering, HUD, direction pad, log, effects, best score, and result card live in `docs/loco-motion.js`.
