# Front Line, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/front-line-core.js`](../../docs/front-line-core.js), [`docs/front-line.js`](../../docs/front-line.js), and [`docs/front-line.html`](../../docs/front-line.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/front-line.html`](../../docs/front-line.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/front-line.html
  ```

- **Controls:** Move and aim with Arrows or WASD. Hold Space to fire. Press G or the Grenade button to throw. R starts a new game. On touch, use the direction pad, Fire, and Grenade.
- **Rules:** Enemy infantry advance and shoot. Sandbags and bunker blocks block bullets. Grenades break both, and only grenades or tank shells damage the bunker. Destroy all three bunker blocks, then reach the exit above them. Step on the tank for seven seconds of armor and heavy shells. Clear three stages. Three lives.
- **Scoring:** A soldier is worth 100 and a bunker block 200. Grenade kills count too. Clearing a stage adds 500 times the stage number. Finishing all three adds 2,000 plus 300 per remaining life. The best final score is stored in `localStorage` under `wlmg-front-line-best`.
- **Not in v0.1:** The original scrolling battlefield, tank sections, different emplacements, music, two-player mode, and online scores. All three stages reuse the same fortress layout with more and faster infantry.
- **Assets and credits:** No external assets. The stone floor, sandbags, bunker gate, exit, soldier, infantry, tank, grenades, bullets, explosions, and banners are drawn on a canvas. This is an original small interpretation of the grenade-and-tank fortress assault.
- **What I learned:** The bunker needs a different tool. Bullets pin the infantry, but the bunker only answers to grenades and tank shells, so the loadout matters and a straight line becomes a small plan. The other lesson is that the tank is a temporary answer: the timer and armor make it a window instead of a new default, and borrowing power works best when it expires.
- **Tuning:** Fortress layout, bunker and sandbag positions, infantry counts and speed, grenade supply, tank time and armor, lives, and scoring live in `docs/front-line-core.js`; canvas art, HUD, touch pad, log, effects, best score, and result card live in `docs/front-line.js`.
