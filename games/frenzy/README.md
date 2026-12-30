# Frenzy, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/frenzy-core.js`](../../docs/frenzy-core.js), [`docs/frenzy.js`](../../docs/frenzy.js), and [`docs/frenzy.html`](../../docs/frenzy.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/frenzy.html`](../../docs/frenzy.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/frenzy.html
  ```

- **Controls:** Move with Arrows or WASD. Your last direction is your aim. Hold Space to fire. R starts a new game. On touch, hold a direction and hold Fire.
- **Rules:** Robots patrol each room and fire when they have a clear line. Player shots destroy cracked walls and robots. The side doors always lead to the next room. Clear every robot before leaving for a bigger bonus. Escape five rooms. Three lives.
- **Scoring:** A robot is worth 100. Leaving a room adds 100 times the room number; clearing every robot first adds another 200 times the room number. Finishing all five adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-frenzy-best`.
- **Not in v0.1:** The original multi-room map, Evil Otto, different robot types, synthesized speech, music, two-player mode, and online scores. All five rooms reuse the same destructible layout with more and faster robots.
- **Assets and credits:** No external assets. The metal floor, solid walls, cracked walls, doors, hunter, robots, shots, particles, and banners are drawn on a canvas. This is an original small interpretation of the destructible-room robot shooter.
- **What I learned:** Cover is temporary. Every cracked wall can disappear, so the room is not a fixed maze but a set of decisions about which hiding place is worth keeping and which one is worth shooting through. The other lesson is that the exit is the pressure: the doors are always open, so the clear-room bonus is what makes staying a choice instead of a requirement.
- **Tuning:** Room layout, robot counts and speed, wall durability, lives, and scoring live in `docs/frenzy-core.js`; canvas art, HUD, touch pad, log, effects, best score, and result card live in `docs/frenzy.js`.
