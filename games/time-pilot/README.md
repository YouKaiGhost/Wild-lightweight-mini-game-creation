# Time Pilot, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/time-pilot-core.js`](../../docs/time-pilot-core.js), [`docs/time-pilot.js`](../../docs/time-pilot.js), and [`docs/time-pilot.html`](../../docs/time-pilot.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/time-pilot.html`](../../docs/time-pilot.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/time-pilot.html
  ```

- **Controls:** Move with Arrows or WASD. Your last direction is your aim. Hold Space to fire. R starts a new game. On touch, hold a direction to move or aim, and hold Fire.
- **Rules:** Clear five eras of sky. The camera follows your plane over a wrapping world, with enemies spawning off-screen and diving, weaving, or chasing. Destroy eight planes to advance an era. Parachutists drift through the sky; touch one to rescue it. A collision or enemy shot costs one life; the current era's kill count is kept. Three lives.
- **Scoring:** An enemy plane is worth 100, a rescue 250, and a canceled enemy shot 5. Clearing an era adds 200 times the era number. Finishing all five adds 1,500 plus 300 per remaining life. The best final score is stored in `localStorage` under `wlmg-time-pilot-best`.
- **Not in v0.1:** Era-specific boss fights, the original enemy roster, cloud terrain hazards, synthesized speech, music, two-player mode, and online scores. The five eras change enemy patterns, speed, and color rather than level layouts.
- **Assets and credits:** No external assets. The sky, clouds, player plane, enemy planes, bullets, parachutists, particles, and banners are drawn on a canvas. This is an original small interpretation of the free-roaming era shooter.
- **What I learned:** The camera is the world. You stay in the middle while the sky slides past, and the wrap means there is no wall to hide behind, only a direction to keep moving. The other lesson is that five eras can share one verb: the enemies change shape and pattern, but the game stays point, shoot, rescue.
- **Tuning:** World size, player speed, fire and spawn timers, enemy speed and turn rates, era quota, lives, and scoring live in `docs/time-pilot-core.js`; canvas art, HUD, touch pad, log, effects, best score, and result card live in `docs/time-pilot.js`.
