# Mario Bros., but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/mario-bros-core.js`](../../docs/mario-bros-core.js), [`docs/mario-bros.js`](../../docs/mario-bros.js), and [`docs/mario-bros.html`](../../docs/mario-bros.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/mario-bros.html`](../../docs/mario-bros.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/mario-bros.html
  ```

- **Controls:** Move with Left/Right or A/D. Press Space or Enter to jump through the platform above. Press Down or S (or the Drop down button on touch) to drop through a platform. R starts a new game. The on-screen Up and Down pad buttons are disabled; touch uses the separate Jump and Drop down buttons.
- **Rules:** Three one-way platforms are stacked in a small sewer arena. Enemies patrol the middle and top platforms. Jumping upward from below flips a walking enemy on the platform overhead onto its back. A flipped enemy recovers after 4.5 seconds; touching or landing on a flipped enemy kicks it out for bonus points. Walking enemies cost one of three lives on contact and reset you to the bottom center with a short invulnerability window. Dropping down lets you return to lower platforms at any time. Clear every enemy to finish the floor; enemies spawn on middle and top tiers, so every target can be bumped from below. Clear three floors.
- **Scoring:** Flipping an enemy is worth 100 and kicking it out is worth 200. Clearing a floor adds 500 times the floor number. Finishing the third adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-mario-bros-best`.
- **Not in v0.1:** The original arcade's exact layouts, side-pipe wraparound, coins, POW blocks, fireballs, bonus phases, music, and two-player co-op. All three floors reuse the same three-platform sewer arena with more enemies and faster patrols.
- **Assets and credits:** No external assets. The sewer wall, pipes, platforms, plumber, shell enemies, flip timers, particles, and banners are drawn on a canvas. This is an original small interpretation of bumping enemies from below and kicking them out on stacked platforms.
- **What I learned:** Bumping turns the platform into a button: a jump from below is both movement and an attack on the platform overhead, so climbing and combat share one input. Flipping needs a follow-up: a bumped enemy is only stunned for a few seconds, so every bump becomes a short two-beat plan to land on it or reach it before it recovers.
- **Tuning:** Platform heights, enemy counts and speeds, jump velocity, gravity, flip time, lives, and scoring live in `docs/mario-bros-core.js`; canvas art, platform and character rendering, HUD, touch controls, log, effects, best score, and result card live in `docs/mario-bros.js`.
