# Warlords, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/warlords-core.js`](../../docs/warlords-core.js), [`docs/warlords.js`](../../docs/warlords.js), and [`docs/warlords.html`](../../docs/warlords.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/warlords.html`](../../docs/warlords.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/warlords.html
  ```

- **Controls:** Rotate your shield counterclockwise with Left or A and clockwise with Right or D. On touch, hold the ↺ Rotate or Rotate ↻ button. R starts a new game.
- **Rules:** Four keeps sit in the corners of a square arena: you at bottom-right and three AI rivals. Each keep has three brick segments and a rotating shield arc; the player shield is wider and turns faster than the AI arcs. A fireball bounces around the arena and speeds up slightly on every wall bounce and shield/brick impact up to a cap. When a fireball meets a shield arc, it reflects across that shield's facing direction and the keep becomes the last deflector. If it slips past the shield and reaches a keep, it breaks one brick, bounces off, and loses its deflector credit. Once a keep has no bricks left, the next fireball hit destroys it. Destroying a rival keep with a fireball you last deflected is worth 1,000 times the siege number; bricks broken on rival keeps by your deflection are worth 50 each. Losing your own keep costs a life, rebuilds it with fresh bricks, grants a short protective window, and resets the fireball to the center. Clearing all three rival keeps adds 500 times the siege number and advances; finishing the third siege adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-warlords-best`.
- **Not in v0.1:** Four human players, the original's shield spin/serve controls, dragon and catapult variants, exact spinner physics, and sound. This version is a single-player three-siege duel against three tracked AI shield arcs.
- **Assets and credits:** No external assets. The stone arena, torch corners, center seal, four keeps with brick segments and shield arcs, glowing fireball with trail, particles, popups, and banners are drawn on a canvas. This is an original small interpretation of deflecting a bouncing fireball to break rival keeps.
- **What I learned:** One control, indirect offense: you only rotate a shield arc, and every bit of offense comes from reflecting fireballs into rival walls, so positioning and timing carry the fight. Shields only work where they are aimed: an arc is narrow and reflects along its facing direction, so leaving a gap or turning too late is the same mistake.
- **Tuning:** Arena geometry, castle positions, shield arc sizes, rotation and AI speeds, fireball speed/boosts, scoring, sieges, and lives live in `docs/warlords-core.js`; canvas art, arena, keeps, shields, fireball, HUD, controls, log, effects, best score, and result card live in `docs/warlords.js`.
