# Circus Charlie, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/circus-charlie-core.js`](../../docs/circus-charlie-core.js), [`docs/circus-charlie.js`](../../docs/circus-charlie.js), and [`docs/circus-charlie.html`](../../docs/circus-charlie.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/circus-charlie.html`](../../docs/circus-charlie.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/circus-charlie.html
  ```

- **Controls:** Press Space or Enter when the moving marker is inside the green target zone. R starts a new game. On touch, tap the big Tap! button.
- **Rules:** Each of the six acts speeds up and has a narrower target than the last. A hit scores and advances; a miss costs one of three lives and repeats the current act. Clear all six acts to finish the show.
- **Scoring:** Each act starts at 300 points plus up to 200 for accuracy. Finishing all six adds 1,500 plus 300 per remaining life. The best final score is stored in `localStorage` under `wlmg-circus-charlie-best`.
- **Not in v0.1:** The original six side-scrolling platform stages, jumping controls, music, bonus lives, and two-player mode. The six acts share one timing bar and differ by speed, target size, and canvas art.
- **Assets and credits:** No external assets. The tent, crowd, Charlie, lion, tightrope, trampoline, juggling balls, fire hoop, cannon, particles, and banners are drawn on a canvas. This is an original small interpretation of the one-button circus timing loop.
- **What I learned:** One button can carry six acts when speed, target size, and staging change instead of the controls. A miss should not erase the act: losing a life and repeating the trick lets the player read the new speed before moving on.
- **Tuning:** Act speeds, target widths, lives, and scoring live in `docs/circus-charlie-core.js`; canvas art, timing bar, HUD, touch button, log, effects, best score, and result card live in `docs/circus-charlie.js`.
