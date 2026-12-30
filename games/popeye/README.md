# Popeye, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/popeye-core.js`](../../docs/popeye-core.js), [`docs/popeye.js`](../../docs/popeye.js), and [`docs/popeye.html`](../../docs/popeye.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/popeye.html`](../../docs/popeye.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/popeye.html
  ```

- **Controls:** Move with Left/Right or A/D. Jump with Up, W, or Space. R starts a new game. On touch, hold the arrow buttons and tap Jump.
- **Rules:** Catch the items Olive throws before they hit the dock. A spinach can charges one punch; with spinach, touching Bluto knocks him off the dock. Without spinach, Bluto or the Sea Hag costs one of three lives. Jumping clears the short Sea Hag. Catch the quota on each of three stages.
- **Scoring:** A caught item is worth 100. Punching Bluto is worth 300. Clearing a stage adds 500 times the stage number. Finishing stage three adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-popeye-best`.
- **Not in v0.1:** The original multi-floor dock, ladders, item types, music, bonus rounds, and two-player mode. All three stages use the same single dock with faster falls and faster enemies.
- **Assets and credits:** No external assets. The harbor sky, water, dock, Olive's window, Popeye, the Sea Hag, Bluto, items, spinach can, particles, and banners are drawn on a canvas. This is an original small interpretation of catching items and using spinach to punch Bluto.
- **What I learned:** Spinach changes the collision rule: without it Bluto is a wall that costs a life, but with it the same touch becomes a 300-point punch, so the player starts steering toward danger. Falling pickups also make the floor a timing game: items only count when they reach the catch band, so arriving early is not enough.
- **Tuning:** Stage quotas, fall speeds, spawn gaps, enemy speeds, jump physics, lives, and scoring live in `docs/popeye-core.js`; canvas art, harbor themes, HUD, arrow and Jump buttons, spinach readout, log, effects, best score, and result card live in `docs/popeye.js`.
