# Defender, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/defender-core.js`](../../docs/defender-core.js), [`docs/defender.js`](../../docs/defender.js), and [`docs/defender.html`](../../docs/defender.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/defender.html`](../../docs/defender.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/defender.html
  ```

- **Controls:** Move with Arrows or WASD. Hold Space to fire; press B for a smart bomb; R starts a new game. On touch, hold the direction pad to fly, hold Fire to shoot, and tap Smart bomb when the screen is crowded.
- **Rules:** Fly a wrap-around sector across five waves. Each wave protects four humans. Landers descend to grab them; shoot a lander while it is carrying someone and the human falls. Catch the falling human to rescue them. If a lander escapes with a human, that human is lost and the lander becomes a mutant. Raiders fly across the sector and fire aimed bolts. A smart bomb clears enemies on screen if at least one is visible. Three lives; losing all four humans costs one life and resets the group. Clear all five waves to win.
- **Scoring:** A lander is worth 150, a mutant 250, a raider 200, and a rescue 500. A smart bomb adds 100 plus the normal kill values. Clearing a wave adds 300 times the wave plus 100 per safe human. Finishing all five waves adds 1,200 plus 300 per remaining life. The best final score is stored in `localStorage` under `wlmg-defender-best`.
- **Not in v0.1:** More enemy types, a planet-explosion cutscene, sound, two-player mode, and online scores. The five waves share one wrap-around sector; later waves add landers, raiders, and speed.
- **Assets and credits:** No external assets. The radar, starfield, terrain, ship, humans, landers, mutants, raiders, lasers, particles, and banners are drawn on a canvas. This is an original small interpretation of the radar-and-rescue shooter.
- **What I learned:** The radar is the real screen. The playfield only shows a slice of the world, so the rescue decision is made by reading the strip and then committing to a direction. A rescue is also a second shot: the abductor has to be hit, and then the falling human has to be caught.
- **Tuning:** World size, wave count, human spots, player speed, fire rate, enemy speeds, rescue radius, lives, bombs, and scoring live in `docs/defender-core.js`; canvas art, radar, HUD, touch pad, log, effects, best score, and result card live in `docs/defender.js`.
