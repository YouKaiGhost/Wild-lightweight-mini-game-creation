# Home Run, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/home-run-core.js`](../../docs/home-run-core.js), [`docs/home-run.js`](../../docs/home-run.js), and [`docs/home-run.html`](../../docs/home-run.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/home-run.html`](../../docs/home-run.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/home-run.html`.
- **Controls:** Space, Enter, X, or K swings; R restarts. On touch, tap the Swing button.
- **Rules:** Each pitch travels from the pitcher toward a 3×3 strike zone over 0.80 s (fastball), 0.98 s (curve), or 1.12 s (changeup); 58% of pitches land in the zone. Swing timing is measured as time remaining until the ball reaches the zone: within 0.11 s is contact, with home run at ≤0.032 s, triple ≤0.055 s, double ≤0.08 s, and single otherwise. Contact on a pitch outside the zone is capped at a single. Hits score 10 points; runs score 100. Taking an in-zone pitch is a strike, taking an outside pitch is a ball; 3 strikes is an out, 4 balls is a walk that advances forced runners (bases-loaded walk scores). Hits advance all runners by the hit's bases. Three outs end the inning and save the best score under `wlmg-home-run-best`.
- **Not in v0.1:** The original's full fielders, pitch selection, multiple innings, two-player play, and sound.
- **Assets and credits:** All original canvas art (dusk sky, floodlights, crowd rows, mowed field, mound and pitcher, 3×3 strike zone, perspective baseball with red seams and trail, swinging red-jersey batter, base diamond inset, particles, rings, popups, and banners).
- **What I learned:** Measuring swing timing as remaining flight time lets three pitch speeds share one set of quality bands, and base flags make walks and singles matter without a full baseball simulation.
- **Tuning:** Pitch types, zone offsets, timing windows, hit tiers, count rules, base advancement, scoring, and logs live in `docs/home-run-core.js`; stadium/zone/ball/batter/base rendering, HUD, input, effects, best score, and result card live in `docs/home-run.js`.
