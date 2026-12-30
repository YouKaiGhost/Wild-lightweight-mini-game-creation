# Yars' Revenge, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/yars-revenge-core.js`](../../docs/yars-revenge-core.js), [`docs/yars-revenge.js`](../../docs/yars-revenge.js), and [`docs/yars-revenge.html`](../../docs/yars-revenge.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/yars-revenge.html`](../../docs/yars-revenge.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/yars-revenge.html
  ```

- **Controls:** Move with Left/Right or A/D. Hold Space, Enter, F, or X to charge the cannon and release to fire. Hold Shift, Z, or E (or hold Shield on touch) for the shield. On touch, hold Left/Right, hold Charge to build and release to fire, and hold Shield to block. R starts a new game.
- **Rules:** Each stage has a moving armored core with a health pool. The glowing core cycles through deterministic attack patterns on a timer: aimed fans, downward cones, rotating spirals, and rings. Holding Charge builds charge from 0 to 1 over 0.95 seconds; releasing fires a shot whose tier depends on charge—below 0.45 (1 damage), 0.45 to 0.95 (2 damage), or full (4 damage). Holding Shield drains energy at 45 per second from 100, blocks enemy bullets, and locks if emptied until released and recharged to 35%; energy recharges at 22 per second while not shielding, and shielding wipes any charge. Movement is slower while charging or shielding. Touching an enemy bullet without an active shield costs a life, clears enemy bullets, resets the Yar to center, and keeps core damage. Each point of credited damage is worth 10 times the stage number, destroying a core adds 1,000 times the stage number, clearing a stage adds 500 times the stage number, and finishing stage three adds 1,500 plus 250 per remaining life. Three stages raise core health, bullet speed, and pattern density.
- **Not in v0.1:** The original game's neutral zone, Zorlon Cannon swipe, shield-eating mechanic, Qotile Swirl phase, and Atari 2600 presentation. All three stages reuse the same arena, charge/shield mechanics, and core pattern types with larger health pools and faster patterns.
- **Assets and credits:** No external assets. The starfield, nebula glows, energy grid, arena rails, rotating shielded core with health bar, glowing bullet patterns, player Yar with charge and shield effects, particles, and banners are drawn on a canvas. This is an original small interpretation of charging a cannon while managing a draining shield against readable bullet patterns.
- **What I learned:** Two held buttons compete for the same timing: Charge asks you to keep holding while bullets close in and Shield asks you to hold another button, and since shielding wipes charge and charging blocks the shield, safety always trades away damage. An energy meter makes defense finite: the shield drains while held and locks if emptied, so releasing early to recharge becomes part of the rhythm and a broken shield during a dense spiral is the most dangerous moment.
- **Tuning:** Stage core health, switch interval and speed multiplier, pattern definitions, player speed and bounds, bullet speed, charge time and damage tiers, shield max/drain/recharge/recover thresholds, collision radii, invulnerability, scoring, and lives live in `docs/yars-revenge-core.js`; canvas art, core/bullet/Yar rendering, HUD meters, touch and hold controls, log, effects, best score, and result card live in `docs/yars-revenge.js`.
