# Night Driver, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/night-driver-core.js`](../../docs/night-driver-core.js), [`docs/night-driver.js`](../../docs/night-driver.js), and [`docs/night-driver.html`](../../docs/night-driver.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/night-driver.html`](../../docs/night-driver.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/night-driver.html`.
- **Controls:** Left/Right arrows or A/D steer; hold Space, X, K, Up arrow, or W for gas; R restarts. On touch, hold Left/Right and hold Gas.
- **Rules:** Survive a 60-second night drive on a dark curved road marked by reflector posts. Holding gas accelerates at 0.42/s up to 240 km/h (full speed = 1); releasing coasts down at 0.22/s. Steering moves the car at 1.95 road-widths/s while the road center follows a three-sine curve, so the car drifts toward the edges through bends. Leaving the road at either reflector-post edge crashes. Oncoming cars spawn from the left/right lanes every 1.9–3.2 s, close in at 165–185 units/s plus your speed, and either pass safely (incrementing passed/streak) or crash if their lateral gap is under 0.32. Any crash stops the car for 1.3 s while the clock keeps running, resets the car to the road center, releases the gas, and logs the reason. Distance scores 1 point per 90 units (about 280 points maximum in a clean 60 s run). When the timer reaches zero the run ends, the final score is logged, and the best score is stored under `wlmg-night-best`.
- **Not in v0.1:** The original's gear shifter, multiple selectable tracks/difficulties, operator-set timers, and sound.
- **Assets and credits:** All original canvas art (starry sky, crescent moon, horizon glow and hills, pseudo-3D curved road with alternating asphalt strips, edge strips, reflector posts with glow, scaled oncoming cars with headlight beams, red player hood with racing stripes, crash smoke/particles/rings, banner, and header time bar).
- **What I learned:** Making crashes freeze the car while the clock keeps running turns every mistake into a direct score cost, and curving road center plus risky gas creates a simple speed-versus-control dial.
- **Tuning:** Timer, speed tuning, curve function, crash timing, scoring, traffic spawning/collision, and events live in `docs/night-driver-core.js`; projection, rendering, HUD, input, log, effects, best score, and result card live in `docs/night-driver.js`.
