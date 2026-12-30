# Dodge 'Em, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/dodge-em-core.js`](../../docs/dodge-em-core.js), [`docs/dodge-em.js`](../../docs/dodge-em.js), and [`docs/dodge-em.html`](../../docs/dodge-em.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/dodge-em.html`](../../docs/dodge-em.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/dodge-em.html`.
- **Controls:** Up/Down arrows or W/S switch lanes inward/outward; hold Space, X, Shift, Right arrow, or D for gas; R restarts. On touch, tap In/Out and hold Gas.
- **Rules:** Drive counterclockwise around a four-lane rounded-square track while rival cars race clockwise. You have 3 turns. Switch lanes only at the four gaps (around positions 0, 20, 40, 60 on an 80-unit lap), one lane per press; pressing early does not buffer, so time presses for when the gap is open. Each set has 80 dots (20 per lane, 1 point each). Clearing a set awards 8 bonus points and lays a fresh set; after 2 sets cleared in a heat a second rival car joins, and clearing 5 sets ends the heat and costs one turn. Rival cars move at 9.2 and 10.2 units/s and move one lane toward you at each gap. Hitting a rival on the same lane within 1.65 units ends the heat and costs one turn. Score carries between heats; the dots, car positions, and rivals reset with 1.2 s of invulnerability. Cruise speed is 10 units/s; holding gas doubles it to 20, which also halves gap timing windows. Best final score is stored under `wlmg-dodge-best`.
- **Not in v0.1:** The original's two-player modes, exact arcade scoring quirks, and sound.
- **Assets and credits:** All original canvas art (rounded-square four-lane night track, glowing cream dots, dashed gap lanes with highlight, red player race car, blue and purple rival cars, green infield with live gap and speed readouts, particles/rings/popups, and header set progress).
- **What I learned:** Restricting lane changes to narrow gaps makes every overtake a prediction, and letting the player trade a wider timing window for double speed turns a simple accelerator into a risk dial.
- **Tuning:** Track geometry, speeds, gap window, dot counts, rival pacing, heat rules, and events live in `docs/dodge-em-core.js`; rendering, HUD, input, log, effects, best score, and result card live in `docs/dodge-em.js`.
