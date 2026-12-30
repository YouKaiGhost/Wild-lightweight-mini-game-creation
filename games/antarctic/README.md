# Antarctic Adventure, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/antarctic-core.js`](../../docs/antarctic-core.js), [`docs/antarctic.js`](../../docs/antarctic.js), and [`docs/antarctic.html`](../../docs/antarctic.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/antarctic.html`](../../docs/antarctic.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/antarctic.html`.
- **Controls:** Left/Right or A/D steers; hold Up or W to accelerate; hold Down or S to brake; Space jumps; R restarts. On touch, hold ◀/▶ to steer, hold ▲ Speed or ▼ Brake, and tap Jump.
- **Rules:** Reach three bases (Australia, France, New Zealand) before their timers run out. There are no lives: timers start at 14, 13, and 12 seconds. Speed starts at 80, settles at 160 when neutral, slows to 80 when braking, and accelerates to 250, 275, or 300. Steering moves 1.25 track units/s on ice and 65% of that in the air. Jumps last about 0.76 s and clear holes and crevasses above 0.3 height units; seals cannot be jumped and must be dodged sideways. The stages hold 4, 5, and 6 flags worth 500 points each; a clean jump over a hole or crevasse adds 30 points. Holes and seals cost 2 s and stun for 0.7 s; crevasses cost 4 s and trap for 1.2 s, with each Jump press while trapped removing 0.22 s. Reaching a base awards 500 points plus 100 per whole second left; reaching all three adds 1,000 points. If the timer hits 0 before the base, the run ends. Best score is stored under `wlmg-antarctic-best`.
- **Not in v0.1:** The original's ten looping stages, propeller flight, fish pickups, difficulty settings, and sound.
- **Assets and credits:** All original canvas art (day, sunset, and aurora night skies, mountains, sea band, perspective ice track with moving stripes, roadside ice shards, igloo bases, flags, holes, crevasses, seal, propeller-hat penguin Penta, particles).
- **What I learned:** Making obstacles steal time and speed instead of lives turns the countdown into the main pressure, and mixing jumpable holes with dodge-only seals makes speed control part of every approach rather than a constant hold of the accelerator.
- **Tuning:** Stage layouts, speed/jump/timer rules, hazards, scoring, and events live in `docs/antarctic-core.js`; rendering, HUD, input, log, effects, best score, and result card live in `docs/antarctic.js`.
