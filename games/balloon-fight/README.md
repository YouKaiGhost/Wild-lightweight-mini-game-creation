# Balloon Fight, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/balloon-fight-core.js`](../../docs/balloon-fight-core.js), [`docs/balloon-fight.js`](../../docs/balloon-fight.js), and [`docs/balloon-fight.html`](../../docs/balloon-fight.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/balloon-fight.html`](../../docs/balloon-fight.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/balloon-fight.html`.
- **Controls:** Left/Right or A/D drifts; hold Space, Up, or W to thrust; R restarts. On touch, hold ◀/▶ and hold Thrust.
- **Rules:** Clear three waves of 2, 3, and 4 rival balloon fighters with 3 lives, each life carrying 2 balloons. Horizontal acceleration is 780 (max 230), gravity 520, thrust 1,150. Bump a rival from above to pop one of its 2 balloons (100 points) and bounce away; popping both makes it fall into the water for another 200 points. A rival hitting you from the side or below pops one of your balloons and knocks you back; losing both balloons costs a life. The water rises 7 units/s from 640 down to a floor of 500; touching it costs a life and raises the water 30 units on respawn. Respawn at the left with 2 balloons and 1.6 s of invulnerability. Wave clears award 500, 800, and 1,200 points; clearing all three adds 1,000 plus 300 per remaining life. Best score is stored under `wlmg-balloon-fight-best`.
- **Not in v0.1:** The original's two-player mode, bonus stages, lightning clouds, spinning floors, and sound.
- **Assets and credits:** All original canvas art (sunset sky, clouds, distant airships, rising animated sea, balloon fighters with twin balloons, thruster flames, particles).
- **What I learned:** Thrust is a rhythm rather than a hold because bumping requires releasing it to fall onto a rival, and the rising water acts as a short wave clock without adding another enemy.
- **Tuning:** Wave layouts, float physics, water rise, scoring, lives, and events live in `docs/balloon-fight-core.js`; rendering, HUD, input, log, effects, best score, and result card live in `docs/balloon-fight.js`.
