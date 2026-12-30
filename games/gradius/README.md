# Gradius, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/gradius-core.js`](../../docs/gradius-core.js), [`docs/gradius.js`](../../docs/gradius.js), and [`docs/gradius.html`](../../docs/gradius.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/gradius.html`](../../docs/gradius.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/gradius.html
  ```

- **Controls:** Move up and down with Up/Down or W/S. Hold Space, F, or J to fire. Press E, Enter, or the Power button to activate the highlighted meter slot. On touch, hold Up or Down to move, hold Fire to shoot, and tap Power. R starts a new game.
- **Rules:** Each run has three stages with three lives. Every stage has two waves of fighters and golden carriers followed by a Big Core boss. Fighters fire aimed shots; carriers drop a power capsule that drifts left when destroyed. Fly into a capsule to collect it for 50 points and add one charge (up to five) to the meter. Each charge moves the highlight: 1 Speed Up adds one permanent speed level (up to three, +42 pixels/second each); 2 Missile adds a secondary slow missile with 2 direct damage and splash damage that fires on its own 0.85-second timer; 3 Double fires two parallel bolts; 4 Laser replaces Double with a piercing 2-damage beam; 5 Option adds an option drone (up to two) that trails the ship and copies its shots. Activating Power spends all five-ish stored charges for the highlighted slot. Fighters are worth 100 times the stage number, carriers 300 times the stage number, core hits 100 times the stage number, destroying a Big Core 1,000 times the stage number, and clearing a stage 500 times the stage number. Finishing stage three adds 1,500 plus 250 per remaining life. A hit costs a life, clears enemy bullets and uncollected capsules, strips every upgrade and stored capsule, returns the ship to the left center, and grants 1.8 seconds of invulnerability. The best final score is stored in `localStorage` under `wlmg-gradius-best`.
- **Not in v0.1:** The original arcade's terrain collision, exact stage layouts, enemy variety, sound, and extra power-up slots. This version uses two patterned waves plus a core boss per stage with five meter upgrades and option followers.
- **Assets and credits:** No external assets. The scrolling parallax starfield, planet, lunar ridge, player fighter, enemy fighters, golden carriers, Big Core boss, glowing capsules, option drones, laser/bolt/missile projectiles, particles, popups, and banners are drawn on a canvas. This is an original small interpretation of collecting capsules to choose from a power meter in a side-scrolling shooter.
- **What I learned:** A meter turns each capsule into a choice: capsules do not grant a fixed upgrade, each moves the highlight along five slots, and pressing Power cashes in everything for the highlighted item, so deciding when to stop collecting is part of the route. Losing a life strips the whole meter: a hit takes not just a life but speed, weapons, options, and stored capsules, which makes avoiding one stray shot worth more than greedily chasing a capsule.
- **Tuning:** Canvas size, player bounds, fire cooldowns, weapon properties, power-meter items, option trail delays, enemy/wave/boss definitions, scoring, and lives live in `docs/gradius-core.js`; canvas art, scrolling background, ships, boss, drifters, HUD, meter, controls, log, effects, best score, and result card live in `docs/gradius.js`.
