# Mappy, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/mappy-core.js`](../../docs/mappy-core.js), [`docs/mappy.js`](../../docs/mappy.js), and [`docs/mappy.html`](../../docs/mappy.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/mappy.html`](../../docs/mappy.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/mappy.html
  ```

- **Controls:** Move with Left/Right or A/D. Press Up or W to bounce when standing on a trampoline; press Down or S near a gap to drop; press E to open or close the nearest door. R starts a new game. On touch, hold Left or Right, tap Up or Down, and tap Door.
- **Rules:** Recover six stolen items across three floors of a small mansion. Trampolines take Mappy up one floor; gaps take him down. Cats chase through the same routes. A closed door blocks both Mappy and the cats, and closing it on a cat squashes the cat. Clear all six items to finish a round; clear three rounds to win. Three lives.
- **Scoring:** An item is worth 100, a squashed cat 150, and the boss cat 300. Clearing a round adds 400 times the round number. Finishing all three rounds adds 1,000 plus 300 per remaining life. The best final score is stored in `localStorage` under `wlmg-mappy-best`.
- **Not in v0.1:** More mansions, bonus items, music, two-player mode, and online scores. The three rounds share one mansion; later rounds add cats and speed.
- **Assets and credits:** No external assets. The mansion, floors, hanging lamps, trampolines, doors, stolen items, Mappy, cats, particles, and banners are drawn on a canvas. This is an original small interpretation of the trampoline-and-door chase.
- **What I learned:** A door is a route, not just a wall. The same door that blocks a cat also blocks Mappy, so the interesting move is to open it, cross, and close it behind you. Trampolines are the vertical verb: the floor plan only makes sense in bounces and drops.
- **Tuning:** Floors, gaps, trampoline and door positions, item spots, cat spawns, speeds, lives, and scoring live in `docs/mappy-core.js`; mansion art, HUD, touch pad, log, effects, best score, and result card live in `docs/mappy.js`.
