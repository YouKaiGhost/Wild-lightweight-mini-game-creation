# Circus Atari, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/circus-atari-core.js`](../../docs/circus-atari-core.js), [`docs/circus-atari.js`](../../docs/circus-atari.js), and [`docs/circus-atari.html`](../../docs/circus-atari.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/circus-atari.html`](../../docs/circus-atari.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/circus-atari.html`.
- **Controls:** Left/Right or A/D slide the seesaw; R starts a new game. On touch, hold the ◀ Move / Move ▶ buttons.
- **Rules:** The clown launches automatically after a short ready delay and bounces in a fixed arc (560 px/s vertical launch under 520 px/s² gravity, about 2.15 s per flight). The opening launch of each life drifts ±48 px/s on alternating launches; seesaw motion adds 22% of its velocity. Catch the clown within the half-width of the 156-px seesaw plus a small edge margin, or a life is lost (three lives; respawn after 0.85 s). Where the clown lands relative to the seesaw center sets its next horizontal speed from −360 to +360 px/s (clamped at ±440 px/s overall), so left-of-center sends it left and right-of-center sends it right. Balloons drift and bounce horizontally; each balloon popped in one flight scores 100, 200, 300, 400, then 500 points as the flight combo grows (maximum ×5), and the combo resets on a bounce or miss. Waves cycle 2, 3, or 4 rows of six balloons; speed starts at 62 px/s and rises 14 px/s per wave, and the seesaw shrinks 9 px per wave down to 84 px. Clearing a wave awards 500 × wave after a 1.15 s pause. Missing three times ends the run and saves the highest score under `wlmg-circus-atari-best`.
- **Not in v0.1:** The original's mode variations, two-player play, bonus timers, and sound.
- **Assets and credits:** All original canvas art (night big top, spotlights, striped curtains, bunting, drifting balloons, clown, striped seesaw and fulcrum, ring floor, dotted landing guide, particles, confetti, popups, and banners) plus CSS legend and card styling.
- **What I learned:** Using the landing point on the catch platform as the aiming control makes one moving plank serve both defense and offense, while a fixed flight time makes each bounce readable and testable.
- **Tuning:** Wave layouts, speeds, seesaw size, gravity/bounce, aiming factors, combo scoring, lives, and timings live in `docs/circus-atari-core.js`; rendering, HUD, input, effects, best score, and result card live in `docs/circus-atari.js`.
