# Spacewar!, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/spacewar-core.js`](../../docs/spacewar-core.js), [`docs/spacewar.js`](../../docs/spacewar.js), and [`docs/spacewar.html`](../../docs/spacewar.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/spacewar.html`](../../docs/spacewar.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/spacewar.html
  ```

- **Controls:** Left/Right or A/D rotate. Up/W thrusts. Space or F fires. R starts a new duel. On touch, hold ◀ or ▶ to rotate, hold Thrust to burn, and hold Fire to shoot.
- **Rules:** Two ships duel around a central star. Thrust changes velocity rather than heading, and the star's gravity bends the flight path of both ships. Torpedoes travel in straight lines and are absorbed by the star. A hit destroys a ship; destroyed ships rebuild after a short delay. The player has three lives, while each enemy destroyed adds 100 points and raises the enemy level. Falling into the star destroys a ship. The run ends when the player's last ship is lost.
- **Scoring:** Each enemy ship destroyed is worth 100 points. The best final score is stored in `localStorage` under `wlmg-spacewar-best`.
- **Not in v0.1:** Hyperspace, local two-player mode, fuel, mines, asteroid fields, sound, and online scores.
- **Assets and credits:** No external assets. The starfield, gravity star, orbit rings, ships, torpedoes, and particles are drawn on a canvas. This is an original small interpretation of the 1962 duel.
- **What I learned:** Thrust is an impulse, not a direction change. The star is both a shared obstacle and a free turning force, so a safe orbit and a firing position are often the same decision.
- **Tuning:** Gravity, turn rate, thrust, speed cap, torpedo speed/lifetime, lives, respawn time, invulnerability, and AI difficulty live in `docs/spacewar-core.js`; canvas art, HUD, touch controls, effects, best score, and overlays live in `docs/spacewar.js`.
