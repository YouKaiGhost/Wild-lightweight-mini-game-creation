# Arkanoid, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/arkanoid-core.js`](../../docs/arkanoid-core.js), [`docs/arkanoid.js`](../../docs/arkanoid.js), and [`docs/arkanoid.html`](../../docs/arkanoid.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/arkanoid.html`](../../docs/arkanoid.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/arkanoid.html
  ```

- **Controls:** Left/Right or A/D move the paddle. Space or Enter launches the ball. R starts a new game. On touch, drag on the court or hold ◀ ▶ to move, then press Launch to serve.
- **Rules:** Clear the brick wall stage by stage. Every third stage adds a second phase after the bricks: the Warden moves across the top, drops falling pods, and must be hit by the ball until its HP reaches zero. Pods cost a life if they hit the paddle; lasers can destroy them. Broken bricks can drop power-ups: wide paddle, multi-ball, slow ball, auto-firing lasers, or an extra life. The run ends when all three lives are gone.
- **Scoring:** Bricks, Warden hits, power-ups, and stage-clear bonuses add points. The best final score is stored in `localStorage` under `wlmg-arkanoid-best`.
- **Not in v0.1:** A level editor, extra bosses, missiles, enemy ships, sound, and online scores.
- **Assets and credits:** No external assets. The court, bricks, paddle, balls, Warden, pods, power-ups, lasers, and particles are drawn on a canvas. This is an original small interpretation of the brick-breaking loop.
- **What I learned:** The paddle is the aim: the contact point changes the outgoing angle. Adding a boss after the bricks reuses the same ball and paddle but changes the question from clearing a wall to hitting a moving target.
- **Tuning:** Court size, brick grid, paddle width/speed, ball speed, stage rows, power-up chances/durations, Warden HP/speed, pod speed, lives, and scoring live in `docs/arkanoid-core.js`; canvas art, HUD, touch controls, effects, best score, and overlays live in `docs/arkanoid.js`.
