# Juno First, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/juno-first-core.js`](../../docs/juno-first-core.js), [`docs/juno-first.js`](../../docs/juno-first.js), and [`docs/juno-first.html`](../../docs/juno-first.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/juno-first.html`](../../docs/juno-first.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/juno-first.html
  ```

- **Controls:** Fly with Arrows or WASD; the last direction is your aim. Hold Space to fire. Press Shift to warp. R starts a new game. On touch, hold a direction, hold Fire, and tap Warp.
- **Rules:** Six waves of divers home in on your ship. Clear every diver to warp to the next wave. You get three warp charges per wave; each warp jumps to the safest point on the field and grants a brief shield. Collisions cost a life. Three lives.
- **Scoring:** A diver is worth 100. Clearing a wave adds 200 times the wave number. Finishing all six adds 2,000 plus 300 per remaining life. The best final score is stored in `localStorage` under `wlmg-juno-first-best`.
- **Not in v0.1:** The original scrolling starfield, enemy shots, radar, two-player mode, synthesized speech, music, and online scores. All six waves use the same free arena with more and faster divers.
- **Assets and credits:** No external assets. The starfield, nebula, player ship, divers, shots, warp beams, particles, and banners are drawn on a canvas. This is an original small interpretation of the free-flight wave shooter.
- **What I learned:** A dodge is a resource. The warp is always strong, so three charges per wave make the player choose when to spend safety, turning a panic button into a plan. The other lesson is that six waves is a run: the fixed count gives the session a shape, with early waves teaching the dive pattern and the last wave asking for everything saved.
- **Tuning:** Arena size, wave count, diver speed and count, warp charges, lives, and scoring live in `docs/juno-first-core.js`; canvas art, HUD, touch pad, log, effects, best score, and result card live in `docs/juno-first.js`.
