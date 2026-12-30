# Skiing, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/skiing-core.js`](../../docs/skiing-core.js), [`docs/skiing.js`](../../docs/skiing.js), and [`docs/skiing.html`](../../docs/skiing.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/skiing.html`](../../docs/skiing.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/skiing.html`.
- **Controls:** A/D or Left/Right carve, S or Down tucks for speed, W or Up brakes; R starts a new run. On touch, hold the ◀ ▶, TUCK, and BRAKE buttons.
- **Rules:** Sixteen alternating red/blue gates spaced 200 px apart down a scrolling snow course, with the first at course position 260 and the finish at 3460. Your skier cruises at 240 px/s; tucking accelerates at 140 px/s² up to 350, braking decelerates at 260 px/s² down to 130, and coasting drifts 70 px/s² back toward 240. Carving builds lateral speed at 1500 px/s² up to 270 px/s and is clamped to x = 86–634. Even gates centre around 268–284 and odd gates around 436–452. At each gate, crossing within 38 px of the centre is clean (+100); within 10 px is perfect (+150); otherwise the gate is missed, adds 2 seconds to the clock and scores nothing. The 20-second clock runs down throughout; crossing the finish line adds 10 points per whole second remaining, capped at the 20-second starting value even when penalties push the clock higher. Reaching zero on the clock before the finish ends the run as a loss. Best score is saved under `wlmg-skiing-best`.
- **Not in v0.1:** The original's downhill/slalom mode select, ski-jump events, moguls, true-perspective course, and sound.
- **Assets and credits:** All original canvas art (snowy forest edges with swaying pines, groomed corduroy slope, sparkles, drifting shadows, banked course edges, finish banner, red/blue gate poles with pennants and crossing guides, skier with skis/poles/scarf and edge tilt, snow spray and gate effects) plus CSS controls, legend, and card styling.
- **What I learned:** Gate spacing and alternating centres turn lateral acceleration limits into a readable carving rhythm, while two-second penalties and a capped finish bonus keep the timer tense without making missed gates unrecoverable.
- **Tuning:** Speeds, lateral acceleration, gate layout/width/scoring windows, penalty, time limit and bonus live in `docs/skiing-core.js`; scrolling slope drawing, skier/gate art, HUD, input (keyboard/touch), effects, best score, and result card live in `docs/skiing.js`.
