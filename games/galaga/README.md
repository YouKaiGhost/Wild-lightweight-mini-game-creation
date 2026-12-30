# Galaga, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/galaga-core.js`](../../docs/galaga-core.js), [`docs/galaga.js`](../../docs/galaga.js), and [`docs/galaga.html`](../../docs/galaga.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/galaga.html`](../../docs/galaga.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/galaga.html
  ```

- **Controls:** Move left and right with the Arrow keys or A/D. Hold Space to fire. R starts a new game. On touch, hold the left or right button and hold Fire.
- **Rules:** Clear three waves of a swaying formation. Enemies periodically dive along curved paths and fire; shoot them before they reach the bottom. One purple boss per wave can capture your ship instead of simply hitting it. After a capture, destroy that boss to rescue the ship and gain a wingman (two shot streams) for the rest of the wave. Three lives.
- **Scoring:** A fighter is worth 100, the boss 250, and a rescue 500 plus the boss. Clearing a wave adds 500 times the wave number. Finishing all three adds 1,500 plus 300 per remaining life. The best final score is stored in `localStorage` under `wlmg-galaga-best`.
- **Not in v0.1:** The original bonus stages, tractor-beam choreography, enemy types, music, two-player mode, and online scores. All waves reuse the same formation with faster dives and more fire.
- **Assets and credits:** No external assets. The star field, formation, fighters, boss, player ship, bullets, tractor beam, particles, and banners are drawn on a canvas. This is an original small interpretation of the formation-dive shooter.
- **What I learned:** The bottom lane is the whole map. With movement reduced to one axis, every decision is about timing and position rather than navigation, and the screen becomes a rhythm of dodges. The other lesson is that capture turns a loss into a target: making the captor killable turns a number going down into a goal, and the rescue into a reward.
- **Tuning:** Formation layout, dive timing, boss cadence, fire rates, lives, and scoring live in `docs/galaga-core.js`; canvas art, HUD, touch lane, log, effects, best score, and result card live in `docs/galaga.js`.
