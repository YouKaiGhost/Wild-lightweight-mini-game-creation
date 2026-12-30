# Pole Position, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/pole-position-core.js`](../../docs/pole-position-core.js), [`docs/pole-position.js`](../../docs/pole-position.js), and [`docs/pole-position.html`](../../docs/pole-position.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/pole-position.html`](../../docs/pole-position.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/pole-position.html
  ```

- **Controls:** Hold ArrowUp / W or Gas to accelerate, ArrowDown / S or Brake to slow down, and ArrowLeft / A or ArrowRight / D to steer. On touch, hold the on-screen Gas, Brake, left, and right buttons. R starts a new game.
- **Rules:** Each stage gives a distance target and a countdown timer. Curvature is a deterministic function of stage and distance; it drifts the car laterally toward the outside of the curve while steering pushes back, scaled by speed. Leaving the road beyond the curb slows the car down and applies extra drag. Traffic cars move forward in their lanes; hitting one costs 2.5 seconds from the timer, cuts speed sharply, stuns the car briefly, and grants a short invulnerability window. Reaching the distance target before the timer runs out clears the stage. The timer reaching zero (including from a crash penalty) costs a life and restarts the same stage with a fresh board while keeping score. Three stages add distance, traffic, speed, and curve level. Distances and speeds are abstract arcade units.
- **Scoring:** Clearing a stage adds 500 times the stage number plus 20 points per whole second left on the clock. Finishing the third stage adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-pole-position-best`.
- **Not in v0.1:** The original arcade's exact track layouts, hills, roadside billboards, engine sound, qualifying grid placement, two-lap grand prix structure, and two-player mode. All three stages reuse the same procedurally curved road and traffic model with higher targets, more traffic, and tighter curves.
- **Assets and credits:** No external assets. The sunset sky, sun, clouds, mountains, grandstands, pseudo-3D road bands, red/white curbs, lane dashes, roadside posts, traffic cars, formula car, smoke, particles, and banners are drawn on a canvas. This is an original small interpretation of steering a formula car through pseudo-3D curves and traffic against a countdown clock.
- **What I learned:** Curves are a lateral force, not a sprite trick: the road bends on screen because curvature pushes the car's lateral position while steering pushes back, so learning a curve means anticipating drift before the car reaches the edge. Time is the real scoreboard: traffic takes 2.5 seconds rather than a life, which makes every collision a hit to the time bonus and makes finishing with seconds to spare worth more than simply surviving.
- **Tuning:** Stage distances, timers, traffic counts and speeds, curve levels, acceleration, braking, drag, steering rate, drift, off-road limits, crash penalty and stun, scoring, and lives live in `docs/pole-position-core.js`; pseudo-3D road projection, sky, cars, HUD, touch controls, log, effects, best score, and result card live in `docs/pole-position.js`.
