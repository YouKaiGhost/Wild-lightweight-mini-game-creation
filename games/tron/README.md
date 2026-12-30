# Tron, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/tron-core.js`](../../docs/tron-core.js), [`docs/tron.js`](../../docs/tron.js), and [`docs/tron.html`](../../docs/tron.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/tron.html`](../../docs/tron.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/tron.html
  ```

- **Controls:** Arrow keys, WASD, or the direction buttons turn the player cycle. You cannot reverse. R starts a new match. On touch, tap a direction to turn.
- **Rules:** Two light cycles move continuously and leave walls behind them. Hit the arena boundary, your own trail, or the AI trail and the round is lost. The first player to win two rounds takes the match. A crash by both cycles is a draw.
- **Scoring:** Each round win adds 500 points; winning the match adds 1,500. The best final score is stored in `localStorage` under `wlmg-tron-best`.
- **Not in v0.1:** The original movie license, multiple AI opponents, a speed boost, arena obstacles, replays, sound, and online scores.
- **Assets and credits:** No external assets. The arena, grid, neon trails, cycles, collision bursts, and banners are drawn on a canvas. This is an original small interpretation of the light-cycle duel.
- **What I learned:** A trail is a moving wall, so space is a boundary both players write together. The AI also needs to count open space, not just pick the next safe cell, or it is too easy to trap.
- **Tuning:** Arena size, round target, speed, start delay, AI mistake chance, and scoring live in `docs/tron-core.js`; canvas art, HUD, D-pad, log, effects, best score, and result card live in `docs/tron.js`.
