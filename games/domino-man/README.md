# Domino Man, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/domino-man-core.js`](../../docs/domino-man-core.js), [`docs/domino-man.js`](../../docs/domino-man.js), and [`docs/domino-man.html`](../../docs/domino-man.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/domino-man.html`](../../docs/domino-man.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/domino-man.html
  ```

- **Controls:** Move with the arrow keys or WASD. Stand near an empty domino pad and press Space to place a domino. R starts a new game. On touch, hold the arrows and tap Place.
- **Rules:** Place every domino pad in the garden before the timer runs out. Bees patrol the lawn and sprinklers pulse on and off; touching either subtracts 2.5 seconds and briefly stuns the gardener. A timeout costs one of three lives and resets the current garden. Clear three gardens.
- **Scoring:** Each placed domino is worth 100. Completing a garden adds 500 times the garden number plus 20 points per remaining second. Finishing the third garden adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-domino-man-best`.
- **Not in v0.1:** The original arcade's exact patio layouts, falling-domino chain reactions, bonus timer presentation, music, and two-player mode. All three gardens use the same free-order pad placement with more pads, more hazards, and tighter timers.
- **Assets and credits:** No external assets. The sky, fence, hedge, lawn, flowers, pads, dominoes, gardener, bees, sprinklers, timer, particles, and banners are drawn on a canvas. This is an original small interpretation of laying dominoes around a lawn under a clock.
- **What I learned:** The clock forces the route: every pad can be visited in any order, so the route is chosen, not given, and the shortest path is not always the safest. Hazards also cost the resource that matters: bees and sprinklers take seconds rather than lives, so the timer is both the fail state and the punishment.
- **Tuning:** Garden pad layouts and timers, bee patrols, sprinkler cycles, movement speed, place cooldown, time penalty, lives, and scoring live in `docs/domino-man-core.js`; canvas art, garden themes, domino pips, HUD, touch pad, timer bar, log, effects, best score, and result card live in `docs/domino-man.js`.
