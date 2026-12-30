# Star Castle, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/star-castle-core.js`](../../docs/star-castle-core.js), [`docs/star-castle.js`](../../docs/star-castle.js), and [`docs/star-castle.html`](../../docs/star-castle.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/star-castle.html`](../../docs/star-castle.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/star-castle.html
  ```

- **Controls:** Move with Arrows or WASD. Your last direction is your aim. Hold Space to fire. R starts a new game. On touch, hold a direction to move or aim, and hold Fire.
- **Rules:** Break three castles. Each castle has three rotating shield rings around a core. Shoot shield segments to open holes, or fire through existing gaps. The core fires aimed shots at your ship. A hit costs one life; you respawn at the bottom of the arena with a short shield. Destroy a core to move to the next castle. Three lives.
- **Scoring:** A shield segment is worth 10 and a core hit 50. Clearing a castle adds 400 plus 200 times the castle number. Finishing all three adds 1,500 plus 300 per remaining life. The best final score is stored in `localStorage` under `wlmg-star-castle-best`.
- **Not in v0.1:** More castles, enemy ships, a rotating arena, shield regeneration, synthesized speech, music, two-player mode, and online scores. The three castles reuse the same arena with faster rings and an angrier core.
- **Assets and credits:** No external assets. The star field, arena, shield rings, core, ship, bullets, particles, and banners are drawn on a canvas. This is an original small interpretation of the rotating-shield siege.
- **What I learned:** Rotation is the lock. A gap is only useful while it lines up, so the castle keeps moving the key and every shot becomes a timing problem. Breaking one ring opens a path, but the next ring is already turning; the fun is choosing between widening a hole and waiting for a better angle.
- **Tuning:** Ring radii, segment counts, rotation speeds, core health, fire timers, lives, and scoring live in `docs/star-castle-core.js`; canvas art, HUD, touch pad, log, effects, best score, and result card live in `docs/star-castle.js`.
