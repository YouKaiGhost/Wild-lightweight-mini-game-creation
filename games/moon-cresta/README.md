# Moon Cresta, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/moon-cresta-core.js`](../../docs/moon-cresta-core.js), [`docs/moon-cresta.js`](../../docs/moon-cresta.js), and [`docs/moon-cresta.html`](../../docs/moon-cresta.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/moon-cresta.html`](../../docs/moon-cresta.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/moon-cresta.html
  ```

- **Controls:** Move with Left/Right or A/D. Hold Space, Enter, F, or X to fire. On touch, hold the Left/Right buttons to steer and hold Fire to shoot. R starts a new game.
- **Rules:** Each run has three stages with two waves of moon bugs per stage and three lives. Enemy formations hover and oscillate in grids and fire aimed volleys (one bolt on stage 1, two on stage 2, three on stage 3). While the ship is below stage three, a golden dock stage drifts down from the top; line the ship up beneath it as it reaches the ship to dock, gain one hull stage (up to three), and earn 200 points. Hull stage 1 fires one bolt, stage 2 fires two parallel bolts, and stage 3 fires three parallel bolts. Each moon bug destroyed is worth 100 times the stage number; clearing a wave adds 100 times the stage number, clearing a stage adds 500 times the stage number, and finishing stage three adds 1,500 plus 250 per remaining life. A hit costs a life, clears enemy bullets, resets the ship to the center as a single stage, and grants 1.6 seconds of invulnerability. If a dock stage passes without docking, another descends after a short delay.
- **Not in v0.1:** The original arcade's split-ship lives, swooping dive paths, exact alien formations, sound, and extra bonus stages. The three stages reuse the same two-wave structure with different grid widths, movement patterns, fire intervals, bullet speeds, and volley counts.
- **Assets and credits:** No external assets. The drifting star field, crescent moon, lunar horizon, glowing winged ship with stacked hull segments, golden descending dock pod with alignment beam, flapping moon bugs, glowing bolts, particles, and banners are drawn on a canvas. This is an original small interpretation of docking upper ship stages to upgrade firepower in a fixed shooter.
- **What I learned:** Docking turns positioning into a power-up: the upgrade drifts down and asks you to hold a line while bullets are in the air, making it a deliberate risk window rather than an automatic reward. A hit peels the whole stack, so firepower lives in the hull stack instead of a permanent level and staying upgraded becomes a choice about when to re-dock.
- **Tuning:** Canvas size, header, playfield constants, ship speeds, fire cooldown, stage wave counts, formation patterns, fire intervals, bullet speeds, volley counts, docking radius/timing, scoring, and lives live in `docs/moon-cresta-core.js`; canvas art, moon bugs, dock pod, stacked ship drawing, HUD, controls, log, effects, best score, and result card live in `docs/moon-cresta.js`.
