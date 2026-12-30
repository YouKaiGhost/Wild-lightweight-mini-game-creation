# Sinistar, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/sinistar-core.js`](../../docs/sinistar-core.js), [`docs/sinistar.js`](../../docs/sinistar.js), and [`docs/sinistar.html`](../../docs/sinistar.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/sinistar.html`](../../docs/sinistar.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/sinistar.html
  ```

- **Controls:** Move with Arrows or WASD. Your last direction is your aim. Hold Space to fire. R starts a new game. On touch, hold a direction to move or aim, and hold Fire.
- **Rules:** Clear three sectors. Collect crystals for points while warrior ships chase and fire. A build bar fills over time; when it completes, Sinistar wakes up, chases you, and fires spreads. Destroy its hull to clear the sector. Warriors respawn; crystals reappear. A warrior, the boss, or a shot costs one life. Three lives.
- **Scoring:** A crystal is worth 100, a warrior 150, and the Sinistar 1,000. Clearing a sector adds 300 times the sector number. Finishing all three adds 1,500 plus 300 per remaining life. The best final score is stored in `localStorage` under `wlmg-sinistar-best`.
- **Not in v0.1:** Worker ships delivering boss pieces, the original Sinistar speech, planetoids, the full warrior roster, music, two-player mode, and online scores. The build bar abstracts the assembly; later sectors build faster and hit harder.
- **Assets and credits:** No external assets. The star field, crystals, player ship, warriors, assembling boss, shots, particles, and banners are drawn on a canvas. This is an original small interpretation of the mine-while-a-boss-builds loop.
- **What I learned:** The bar is the monster. The build meter is an enemy you can read but not shoot, and it turns every crystal run into a negotiation with the clock. The other lesson is that a sector is a small economy of attention: crystals are score, warriors are pressure, and the boss is the deadline.
- **Tuning:** Arena bounds, player speed, fire timers, crystal count, warrior and boss stats, build time, lives, and scoring live in `docs/sinistar-core.js`; canvas art, HUD, touch pad, log, effects, best score, and result card live in `docs/sinistar.js`.
