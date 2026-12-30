# Berzerk, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/berzerk-core.js`](../../docs/berzerk-core.js), [`docs/berzerk.js`](../../docs/berzerk.js), and [`docs/berzerk.html`](../../docs/berzerk.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/berzerk.html`](../../docs/berzerk.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/berzerk.html
  ```

- **Controls:** Move with Arrows or WASD. Your last direction is your aim. Hold Space to fire. R starts a new game. On touch, hold a direction to move or aim, and hold Fire.
- **Rules:** Clear five robot rooms. Destroy every robot to unlock the exit door on the right, then step into it. Evil Otto appears if you take too long and chases you through the room. Three lives; a robot laser, contact, or Otto touch costs one life and resets the current room. Later rooms have more robots.
- **Scoring:** A robot is worth 100. Clearing a room adds 200 plus 100 times the room number. Finishing five rooms adds 1,000 plus 300 per remaining life. The best final score is stored in `localStorage` under `wlmg-berzerk-best`.
- **Not in v0.1:** More rooms, more robot types, synthesized speech, a room editor, music, two-player mode, and online scores. The five rooms share the same grid size; later rooms add robots and tougher layouts.
- **Assets and credits:** No external assets. The neon room walls, exit door, hero, robots, Evil Otto, laser beams, particles, and banners are drawn on a canvas. This is an original small interpretation of the room-to-room robot chase.
- **What I learned:** Aim is a move. The last direction you press is also your shooting stance, so where you stand and where you point are one decision. The exit is a promise: the door stays locked until the room is clear, and Evil Otto is the clock that makes you hurry.
- **Tuning:** Room layouts, robot counts, movement and fire timers, Otto delay, lives, and scoring live in `docs/berzerk-core.js`; canvas art, HUD, touch pad, log, effects, best score, and result card live in `docs/berzerk.js`.
