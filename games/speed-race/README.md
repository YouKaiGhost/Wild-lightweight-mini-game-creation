# Speed Race, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/speed-race-core.js`](../../docs/speed-race-core.js), [`docs/speed-race.js`](../../docs/speed-race.js), and [`docs/speed-race.html`](../../docs/speed-race.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/speed-race.html`](../../docs/speed-race.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/speed-race.html`.
- **Controls:** Hold W or Up for gas, S or Down to brake, and A/D or Left/Right to steer; R starts a new race. On touch, hold the ◀ ▶ steer buttons, GAS, and BRAKE.
- **Rules:** Vertical four-lane highway (460 px wide, lane centers at 187.5/302.5/417.5/532.5). Your car starts at 190 px/s, coasts back toward 190, accelerates at 240 px/s² to 430, and brakes at 380 px/s² to 110. Steering moves at 280 px/s; pushing into either road edge clamps the car, emits a scrape, and slows it by 300 px/s². Traffic spawns at 95–180 px/s and moves at the relative speed (your speed minus its speed), so accelerating raises both distance rate and closing speed. Distance grows by 0.08 metres per pixel travelled (about 34 m/s at top speed); score is one point per metre. Passing a slower car counts a pass and removes it behind you; faster cars can leave through the top. Spawn interval starts at 0.95 s, falls 0.07 s per 700 m, and bottoms out at 0.56 s, with at most 8 traffic cars. A collision costs one of 3 cars, freezes the world for 0.85 s, removes the car you hit, and restarts you at 140 px/s with 2.2 s of invulnerability counted from the crash (about 1.35 s of it remains after the freeze). The third crash ends the run. Best distance is saved under `wlmg-speed-race-best`.
- **Not in v0.1:** The original's gears, skidding tire marks, two-player alternating play, lap goals, and sound.
- **Assets and credits:** All original canvas art (dusk highway shoulders, scrolling posts/tufts, rumble strips, lane dashes, asphalt texture, five traffic-car palettes, blue number-7 player car with headlights/boost, speed streaks, sparks, explosion particles, popups, and banners) plus CSS controls, legend, and card styling.
- **What I learned:** Moving every traffic car by relative speed lets one number drive both score and danger, while freezing the world for a short crash pause prevents chain collisions and makes mistakes readable.
- **Tuning:** Road/speeds, throttle and brake rates, steering, scrape scrub, spawn interval/cap, crash pause and invulnerability live in `docs/speed-race-core.js`; scrolling projection, car art, HUD, input (keyboard/touch), effects, best score, and result card live in `docs/speed-race.js`.
