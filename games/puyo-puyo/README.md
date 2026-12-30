# Puyo Puyo, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/puyo-puyo-core.js`](../../docs/puyo-puyo-core.js), [`docs/puyo-puyo.js`](../../docs/puyo-puyo.js), and [`docs/puyo-puyo.html`](../../docs/puyo-puyo.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/puyo-puyo.html`](../../docs/puyo-puyo.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/puyo-puyo.html
  ```

- **Controls:** Move with Left/Right or A/D. Rotate with Up/W/X. Hold Down or S to soft-drop. Space or Enter hard-drops. R starts a new game. On touch, use the five buttons below the board; hold the down button to soft-drop.
- **Rules:** A pair falls into an 8×12 board. Move and rotate it, then let it land. Four or more connected puyos of the same color clear, the stack falls, and any new group clears again. Each extra clear in the same drop is another chain step. The stack starts near the top, and the fall speed rises as more puyos are cleared. If the next pair cannot spawn, the run ends.
- **Scoring:** A clear starts at 60 points for four puyos and grows with group size, simultaneous groups, and chain depth. The panel tracks score, best chain, level, and the best final score. The best is stored in `localStorage` under `wlmg-puyo-puyo-best`.
- **Not in v0.1:** A CPU opponent, garbage/nuisance puyos, all-clear bonuses, special puyos, two-player versus, sound, and online scores.
- **Assets and credits:** No external assets. The board, puyos, eyes, next preview, particles, chain banner, and level decorations are drawn on a canvas. This is an original small interpretation of the falling-pair chain loop.
- **What I learned:** A chain is a plan for what falls next, not just a plan for the current color. The pair is a small decision that changes the shape of the stack several moves later.
- **Tuning:** Board size, colors, fall speed, scoring, chain power, and level thresholds live in `docs/puyo-puyo-core.js`; canvas art, HUD, next preview, touch controls, effects, best score, and overlays live in `docs/puyo-puyo.js`.
