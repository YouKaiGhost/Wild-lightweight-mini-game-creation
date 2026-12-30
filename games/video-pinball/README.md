# Video Pinball, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/video-pinball-core.js`](../../docs/video-pinball-core.js), [`docs/video-pinball.js`](../../docs/video-pinball.js), and [`docs/video-pinball.html`](../../docs/video-pinball.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/video-pinball.html`](../../docs/video-pinball.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/video-pinball.html`.
- **Controls:** Hold Left/Right arrows or A/D for the left/right flippers; Space, Up, W, or X launches the ball; R restarts. On touch, hold the flipper buttons and tap Launch.
- **Rules:** A 540×536 pinball table starts with 3 balls. Press Launch to serve from the bottom plunger at up to 900 px/s. Gravity pulls at 620 px/s², drag is 0.08/s, top speed is 1,050 px/s, and outer walls bounce at 82%. Flippers are 72 px paddles rotating at up to 18 rad/s from rest (0.42 rad) to active (−0.42 rad on the left, π+0.42 on the right) and transfer contact-point velocity to the ball. Three bumpers score 100 each with a 0.1 s scoring cooldown; four drop targets score 250 each; clearing all four adds a 500 bonus and resets them after 0.9 s. Two slanted guide rails funnel side drops toward the flippers. Below the y=622 drain line the ball is lost; the next ball waits on the plunger until launched. Losing the third ball ends the run, and the best score is stored under `wlmg-video-pinball-best`.
- **Not in v0.1:** The original's spinning bumper, ball-catching posts, bonus multiplier/extra-ball systems, table variations, and sound.
- **Assets and credits:** All original canvas art (neon cabinet and playfield, stars, decorative arcs, glowing bumpers, drop targets, rails, rotating flippers, steel ball, spring/plunger, particles, rings, popups, and banners).
- **What I learned:** Flippers feel physical when they transfer contact-point velocity instead of applying a fixed kick, and lower guide rails make side drains recoverable while keeping the center gap risky.
- **Tuning:** Table physics, flippers, bumpers, drop targets, drain/substeps, scoring, and logs live in `docs/video-pinball-core.js`; rendering, HUD, input, effects, best score, and result card live in `docs/video-pinball.js`.
