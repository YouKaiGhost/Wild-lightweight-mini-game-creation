# Swimmer, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/swimmer-core.js`](../../docs/swimmer-core.js), [`docs/swimmer.js`](../../docs/swimmer.js), and [`docs/swimmer.html`](../../docs/swimmer.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/swimmer.html`](../../docs/swimmer.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/swimmer.html
  ```

- **Controls:** Use Up/Down or W/S to change lanes vertically, and Left/Right or A/D to move within the river. R starts a new game. On touch, hold or tap the on-screen arrows to steer, change lanes, and adjust position.
- **Rules:** Swim upstream across four river lanes, each with its own current. Upstream progress speed is 180 minus the current of your current lane, so calm lanes (35–60) advance faster and fast lanes (105–135) slow you down. Objects pass at a constant screen speed; Up/Down changes lanes with a short 0.16-second lane-change cooldown, and Left/Right lets you meet fruit or slip around hazards horizontally. Each stretch has six fruit and seven, eight, or nine floating hazards (logs, rocks, crates). Fruit is worth 100 points. Touching a hazard costs one of three lives, pushes your progress back 80, resets your screen position to the left edge, and gives a short invulnerability window. Reach the distance goal to clear the stretch; currents, goals, and hazard counts change across three stretches.
- **Scoring:** Fruit is worth 100. Clearing a stretch adds 500 times the stretch number. Finishing the third adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-swimmer-best`.
- **Not in v0.1:** The original arcade's exact sprites, whirlpools, diving or split-river segments, bonus items, music, and two-player mode. All three stretches reuse the same four-lane river with stronger currents, a longer goal, and more hazards.
- **Assets and credits:** No external assets. The sky, hills, river banks, four current-colored lanes, chevron current markers, swimming snorkeler, fruit, logs, rocks, crates, particles, and banners are drawn on a canvas. This is an original small interpretation of swimming upstream through current-aware lanes while collecting fruit and dodging floating hazards.
- **What I learned:** Current turns lanes into trade-offs: a lane is not only safe or dangerous, it also changes how fast the finish arrives, so choosing a lane means weighing progress against the fruit and hazards passing through it. Lane switching needs a short commitment, so fruit and hazards cannot be chased instantly and every incoming object becomes a decision made one beat earlier.
- **Tuning:** Lane count, currents, goals, fruit and hazard schedules, swim and scroll speeds, lane-switch cooldown, lives, and scoring live in `docs/swimmer-core.js`; canvas art, river and lane rendering, HUD, touch controls, log, effects, best score, and result card live in `docs/swimmer.js`.
