# Space Zap, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/space-zap-core.js`](../../docs/space-zap-core.js), [`docs/space-zap.js`](../../docs/space-zap.js), and [`docs/space-zap.html`](../../docs/space-zap.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/space-zap.html`](../../docs/space-zap.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/space-zap.html
  ```

- **Controls:** Press ArrowUp / W, ArrowDown / S, ArrowLeft / A, or ArrowRight / D to fire outward along that lane. Hold a direction to keep firing. On touch, hold one of the four direction fire buttons. R starts a new game.
- **Rules:** A fixed base sits at the center of four cardinal lanes. Enemies spawn from the outer edge of a random lane and fly straight toward the core. Bullets travel outward along the chosen lane and destroy enemies on contact; every shot shares one 0.13-second cooldown. Scouts have one hit point and armored cruisers have two (they flash when damaged). Reaching the core costs a life, clears all enemies and bullets, grants a short invulnerability window, and queues cleared survivors to spawn again so the quota stays reachable while kill progress is kept. Destroy the sector quota (14, 18, then 22) to advance; each sector adds faster spawns, faster enemies, and a higher chance of armored cruisers.
- **Scoring:** Scouting ships are worth 100 times the sector number, armored cruisers 250 times the sector number, clearing a sector adds 500 times the sector number, and finishing the third sector adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-space-zap-best`.
- **Not in v0.1:** The original arcade's exact cabinet art, spinner-style movement, bonus lives, sound, and two-player mode. All three sectors reuse the same four lanes and two enemy types with faster spawns and more armor.
- **Assets and credits:** No external assets. The starfield, four lane corridors with warning chevrons, octagonal core base with four turrets, pulse ring, scouts, armored cruisers, plasma bolts, particles, and banners are drawn on a canvas. This is an original small interpretation of defending a central core by firing along four cardinal lanes.
- **What I learned:** One cooldown, four lanes: the core fires one shot at a time across all four lanes, so every shot is a choice about which approach is most urgent, and a fast scout near the core usually outranks a slow cruiser far out. Armor asks for commitment: cruisers take two hits and flash when damaged, so switching away after one hit leaves a wounded enemy that still needs finishing and lane order matters as much as accuracy.
- **Tuning:** Lane geometry, core radius, bullet speed and cooldown, enemy hit points and speeds, spawn intervals, heavy chance, scoring, and lives live in `docs/space-zap-core.js`; canvas art, base and enemy rendering, HUD, touch fire buttons, log, effects, best score, and result card live in `docs/space-zap.js`.
