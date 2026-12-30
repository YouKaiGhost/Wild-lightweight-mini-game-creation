# Carnival, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/carnival-core.js`](../../docs/carnival-core.js), [`docs/carnival.js`](../../docs/carnival.js), and [`docs/carnival.html`](../../docs/carnival.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/carnival.html`](../../docs/carnival.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/carnival.html
  ```

- **Controls:** Move the cannon with Left/Right or A/D. Hold Space, Enter, F, or X (or hold Fire on touch) to shoot upward; each shot has a 0.2-second cooldown. Hold Move left/right on touch to slide the cannon. R starts a new game.
- **Rules:** Each show has a target quota and a fixed ammo supply. Three rows of targets (ducks worth 100 on the bottom row, rabbits 200 in the middle, owls 300 on top) move across the screen and wrap around; hit targets respawn from the far side after a short delay. A golden star prize crosses the rows periodically and is worth 500 points and 2 extra bullets (ammo is capped at 30). If bullets reach zero while any shot is still in flight, the game waits for those shots to resolve; if the quota is still unmet and no bullets remain, one of three lives is lost and the same show restarts with full ammo and a fresh board while score is kept. Clearing the quota ends the show, awards 500 times the show number plus 25 per leftover bullet, and moves to the next show with a larger quota, fewer spare bullets relative to it, and faster targets across three shows.
- **Scoring:** Duck 100, rabbit 200, owl 300, star prize 500, show clear 500 × show number plus 25 per bullet left, finishing the third show 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-carnival-best`.
- **Not in v0.1:** The original arcade's exact target sprites, moving pipes, bonus-letter rounds, music, and two-player mode. All three shows reuse the same three target rows and star prize with faster speeds, shorter respawns, and higher quotas.
- **Assets and credits:** No external assets. The carnival tent background, bunting, curtains, stage floor and audience silhouettes, duck/rabbit/owl targets, golden star prize, cannon, bullets, particles, and banners are drawn on a canvas. This is an original small interpretation of ammo-limited shooting-gallery play with moving target rows and bonus prizes.
- **What I learned:** Scarce bullets make every miss count: a show hands you just a few more bullets than targets, so firing early or chasing a fast target drains the chamber and waiting for a clean line matters more than shooting quickly. Prize stars refill the economy: the golden star adds points and two bullets while crossing moving rows, so deciding whether to spend a shot on it is its own small risk.
- **Tuning:** Target rows, speeds, respawn delays, show quotas and ammo supplies, star prize timing and ammo, scoring, and lives live in `docs/carnival-core.js`; canvas art, target and cannon rendering, HUD, touch buttons, log, effects, best score, and result card live in `docs/carnival.js`.
