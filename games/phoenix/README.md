# Phoenix, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/phoenix-core.js`](../../docs/phoenix-core.js), [`docs/phoenix.js`](../../docs/phoenix.js), and [`docs/phoenix.html`](../../docs/phoenix.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/phoenix.html`](../../docs/phoenix.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/phoenix.html
  ```

- **Controls:** Move with Left/Right or A/D. Hold Space, Enter, F, or X (or hold Fire on touch) to shoot upward; shots have a 0.16-second cooldown. Press Shift, Z, or E (or tap Shield) to raise the shield. R starts a new game.
- **Rules:** Each stage is a deterministic sequence of bird waves followed by a mothership. Birds spawn in V, line, or sweep patterns, oscillate horizontally and descend, wrapping back to the top until shot down; touching one without a shield costs a life. Clearing all birds starts the next wave. The mothership moves side to side, has a health pool, and fires aimed volleys whose shot count grows with the stage (1, 2, then 3 bullets). Each run has 1.2-second shield that destroys birds on contact and absorbs boss bullets, with a 2.8-second cooldown from activation. Without a shield, touching a bird or boss shot costs a life, clears enemy bullets, and respawns the ship at the center with brief invulnerability, keeping cleared waves and boss damage. Destroying the mothership clears the stage. Three stages add birds, health, speed, and tighter boss fire.
- **Scoring:** Each bird is worth 100 times the stage number, each boss hit 50 times the stage number, destroying the mothership 1,000 times the stage number, clearing a stage 500 times the stage number, and finishing the third stage 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-phoenix-best`.
- **Not in v0.1:** The original arcade's five-wave structure, wing-flapping phoenix sprites, descending boss weak points, bonus life thresholds, sound, and two-player mode. All three stages reuse the same three bird patterns, looping wrap, mothership and shield mechanics with larger and faster waves.
- **Assets and credits:** No external assets. The starfield, nebula glows, moon, horizon silhouette, flapping birds, mothership with health bar, player ship, shield bubble, bullets, particles, and banners are drawn on a canvas. This is an original small interpretation of fighting patterned bird waves and a mothership with a temporary recharging shield.
- **What I learned:** A shield with a cooldown is a pacing tool: it lasts just over a second and needs almost three seconds to recharge, so the player must spend it on the moment that matters instead of holding it permanently. Waves are readable scripts: each wave is a small deterministic pattern and the boss fires aimed spreads that grow with the stage, so once the rhythm is readable the challenge shifts from reacting to planning the next shield.
- **Tuning:** Player bounds and speed, bullet speed and cooldown, wave counts and patterns, bird speeds and oscillation, mothership health and volleys, shield duration and cooldown, collision radii, invulnerability, scoring, and lives live in `docs/phoenix-core.js`; canvas art, bird and mothership rendering, HUD, touch controls, log, effects, best score, and result card live in `docs/phoenix.js`.
