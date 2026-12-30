# Jump, but one tap

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/jump-core.js`](../../docs/jump-core.js), [`docs/jump.js`](../../docs/jump.js), and [`docs/jump.html`](../../docs/jump.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/jump.html`](../../docs/jump.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/jump.html
  ```

- **Controls:** Hold the pointer or Space to charge; release to jump. R starts a new game. On touch, hold an intersection-free area of the board and release.
- **Rules:** Each successful landing on the next block scores 1. A landing inside the centre mark scores 2 and counts as a perfect. Missing the next block — short or far — ends the run. There is no timer.
- **Best score:** The best score is stored in `localStorage` under `wlmg-jump-best`.
- **Camera:** Every block sits on one isometric line. After a landing, the player and camera glide to the new block centre, so the next block is always in view.
- **Not in v0.1:** Sound, combos beyond the perfect bonus, multiple jump directions, difficulty levels, cloud saves, and unlockable characters.
- **Assets and credits:** None. The blocks, character, stars, shadows, and power effects are drawn on a canvas.
- **What I learned:** A one-button game is still a state machine: ready, charging, jumping, settling, falling, and over. Keeping those states explicit makes it hard to charge twice or jump from mid-air. The camera is the other half of the trick: because the player is always anchored at the same screen point after a landing, an endless line of blocks can fit in one small canvas.
- **Tuning:** Jump range, gap and block-size ranges, perfect tolerance, and platform generation live in `docs/jump-core.js`; charge rate, animation timing, camera easing, drawing, input, and local best live in `docs/jump.js`.
