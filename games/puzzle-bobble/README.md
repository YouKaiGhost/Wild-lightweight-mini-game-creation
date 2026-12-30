# Puzzle Bobble, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/puzzle-bobble-core.js`](../../docs/puzzle-bobble-core.js), [`docs/puzzle-bobble.js`](../../docs/puzzle-bobble.js), and [`docs/puzzle-bobble.html`](../../docs/puzzle-bobble.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/puzzle-bobble.html`](../../docs/puzzle-bobble.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/puzzle-bobble.html
  ```

- **Controls:** Drag on the court to aim, or use Left/Right or A/D. Space or Enter shoots. R starts a new game. On touch, drag to aim and press Shoot.
- **Rules:** Shoot the current bubble into the hex wall. It bounces off the left and right walls. Three or more connected bubbles of the same color pop; bubbles left without a path to the ceiling fall for extra points. Every seven resolved shots adds a new top row and pushes the wall down. If a bubble reaches the bottom danger line, the run ends.
- **Scoring:** Popped groups and dropped bubbles add points; the current and next bubbles are shown in the panel. The best final score is stored in `localStorage` under `wlmg-puzzle-bobble-best`.
- **Not in v0.1:** Two-player versus, special bubbles, ceiling hazards, extra colors, sound, and online scores.
- **Assets and credits:** No external assets. The board, bubbles, shooter, aim line, danger line, particles, and banners are drawn on a canvas. This is an original small interpretation of the bubble-shooter loop.
- **What I learned:** Aiming is a small ricochet plan, and the ceiling drop turns every miss into a little pressure. Popping a group is only half the value; the bubbles it leaves unsupported are the other half.
- **Tuning:** Board size, colors, bubble radius, shot speed, ceiling interval, scoring, and starting rows live in `docs/puzzle-bobble-core.js`; canvas art, HUD, touch controls, effects, best score, and overlays live in `docs/puzzle-bobble.js`.
