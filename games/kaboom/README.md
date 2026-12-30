# Kaboom!, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/kaboom-core.js`](../../docs/kaboom-core.js), [`docs/kaboom.js`](../../docs/kaboom.js), and [`docs/kaboom.html`](../../docs/kaboom.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/kaboom.html`](../../docs/kaboom.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/kaboom.html`.
- **Controls:** ArrowLeft/A and ArrowRight/D slide the bucket stack; R restarts. On touch, hold ◀ Left or Right ▶ and tap New game to restart.
- **Rules:** Slide a stack of 3 water buckets along the roof (speed 360 px/s, clamped to the roof edges) to catch bombs the Mad Bomber drops while pacing the girder above. Each bomb must be within 30 px of the top bucket's center when it reaches the catch line at y = 522; if it passes that line, it cannot be caught lower and triggers a miss when it hits y = 610. Bombs fall straight down at the current group's speed. Groups follow the original staircase: 10, 20, 30, 40, 50, 75, 100, then 150 bombs per group, worth 1–8 points each, with rising fall speed, drop rate, and bomber speed; group 8 repeats at its maximum values. Catching every bomb clears the group and moves to the next one. Missing a bomb makes every active bomb explode, loses one bucket, and resets the group: at group 1 you restart the full 10-bomb group; at group 2+ you drop one group and must catch half its normal bombs to return to the group where you missed. Every 1,000-point threshold reached restores one missing bucket (never above 3); reaching a threshold with all 3 buckets does not bank a spare. Score is capped at 999,999 and the game ends when the last bucket is lost. Best final score is stored under `wlmg-kaboom-best`.
- **Not in v0.1:** Two-player mode, the Atari paddle controller, difficulty switches, the 10,000-point Mad Bomber special, and sound.
- **Assets and credits:** All original canvas art (night rooftop sky with moon, stars, skyline, bunting and fairy lights; steel girder; striped Mad Bomber with a bomb in hand and laughing/shocked reactions; three-bucket stack with water, metal bands, rolling cart and catch-line guide; black bombs with trails, sparks and passed-bomb red glow; splash/explosion effects, blasts, rings, particles, and popups).
- **What I learned:** Making one mistake clear the board and step the difficulty down one rung turns a reflex game into a risk budget; layering 1,000-point bucket refills on top creates the same push-and-pull between greed and safety that the original paddle game had.
- **Tuning:** Group table, bucket/bomber speeds, catch and miss lines, rollback quotas, bucket thresholds, scoring, and events live in `docs/kaboom-core.js`; rendering, HUD, input, log, effects, best score, and result card live in `docs/kaboom.js`.
