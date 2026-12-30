# Gyruss, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/gyruss-core.js`](../../docs/gyruss-core.js), [`docs/gyruss.js`](../../docs/gyruss.js), and [`docs/gyruss.html`](../../docs/gyruss.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/gyruss.html`](../../docs/gyruss.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/gyruss.html
  ```

- **Controls:** Rotate around the ring with Left/Right or A/D. Hold Space, Enter, F, or X (or tap and hold Fire on touch) to shoot inward; every shot has a 0.16-second cooldown. Hold Rotate left/right on touch to orbit. R starts a new game.
- **Rules:** The ship orbits a ring at radius 236 around the center. Enemies spawn at the center in chains of three or four, curve outward along one of two swirl directions, then orbit just inside the ring. Bullets travel radially inward from the ship's angle and destroy enemies on contact. Destroy the wave quota (14, 18, then 22 enemies across three warps) to clear the warp. If an orbiter touches the ship, one of three lives is lost, the ship and enemies reset (keeping kill progress and adjusting pending spawns), and the ship gets a short invulnerability window. Warps get faster, more numerous, and denser.
- **Scoring:** Each enemy is worth 100 times the warp number. Clearing warp 1/2/3 adds 500/1,000/1,500. Finishing warp 3 adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-gyruss-best`.
- **Not in v0.1:** The original arcade's exact wave patterns, bonus stages, power-ups, two-player mode, music, and the full pseudo-3D tunnel art. All three warps reuse the same ring, swirl paths, and enemy types with faster speeds and larger quotas.
- **Assets and credits:** No external assets. The space background, rotating tunnel spokes, stars, rings, central core, ship, enemies, bullets, particles, and banners are drawn on a canvas. This is an original small interpretation of orbiting a ring while firing inward at enemies that spiral out from a center.
- **What I learned:** Orbiting turns shooting into positioning: the ship slides around the ring faster than the enemies orbit inside it, so every threat is a choice between turning to line up a shot and moving away. Spirals make spawns readable: enemies always leave the center and curve outward along a known swirl direction, so the player can pre-aim before they reach the ring.
- **Tuning:** Ring radii, player rotation speed, bullet speed and cooldown, chain sizes, spawn intervals, enemy speeds and orbit speeds, hit radii, scoring, and lives live in `docs/gyruss-core.js`; canvas art, ship and enemy rendering, HUD, touch buttons, log, effects, best score, and result card live in `docs/gyruss.js`.
