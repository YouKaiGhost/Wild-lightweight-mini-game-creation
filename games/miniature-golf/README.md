# Miniature Golf, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/miniature-golf-core.js`](../../docs/miniature-golf-core.js), [`docs/miniature-golf.js`](../../docs/miniature-golf.js), and [`docs/miniature-golf.html`](../../docs/miniature-golf.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/miniature-golf.html`](../../docs/miniature-golf.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/miniature-golf.html`.
- **Controls:** Left/Right or A/D aim while the ball is still; hold Space or Enter to charge, release to putt; R starts a new round. On touch, hold the Aim buttons to rotate the guide, then hold Putt to charge and release.
- **Rules:** Nine top-down holes (pars 2, 3, 3, 3, 3, 4, 4, 4, 4; round par 30). Aim rotates at 2.3 rad/s. The power meter rises at 1.05 per second from 0 to 1 and swings back down, so releasing chooses the power; minimum power is 12% and top ball speed is 720 px/s. The ball decelerates at 150 px/s², bounces off the outer boards and rectangular bumpers at 82% of its normal speed, and stops at 9 px/s or less. A ball that enters the cup radius slower than 350 px/s is holed; faster balls roll over it. Sinking the ball or reaching 7 strokes ends the hole, and play continues automatically after 0.85 s. Finishing hole 9 ends the round, and the fewest total strokes is saved under `wlmg-miniature-golf-best`.
- **Not in v0.1:** The original's windmill and moving hazards, angled rails, slope contours, scorecard per-player names, and sound.
- **Assets and credits:** All original canvas art (wooden frame, striped felt, cup and numbered flag, tees, bumper walls, shaded ball, aim guide, power meter, particles, rings, popups, and banners) plus CSS legend and card styling.
- **What I learned:** A ping-pong power meter makes release timing matter even without a moving aim, and one circle-vs-rectangle collision routine plus a coarse-grid reachability check can validate nine data-only layouts.
- **Tuning:** Hole layouts and pars, speed, friction, bounce, cup capture, charge rate, pickup cap, and timing live in `docs/miniature-golf-core.js`; rendering, HUD, input, effects, best score, and result card live in `docs/miniature-golf.js`.
