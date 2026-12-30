# Flicky, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/flicky-core.js`](../../docs/flicky-core.js), [`docs/flicky.js`](../../docs/flicky.js), and [`docs/flicky.html`](../../docs/flicky.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/flicky.html`](../../docs/flicky.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/flicky.html
  ```

- **Controls:** Move in eight directions with the arrow keys or WASD. R starts a new game. On touch, hold the on-screen arrows to move.
- **Rules:** Touch each chick in the garden to gather it into your flock. Gathered chicks orbit around you and stay gathered after a hit. When every chick is gathered, the birdhouse exit at the lower right opens; reach it to clear the garden. Cats chase you across the lawn, and touching one costs one of three lives and resets positions. A cat hit also resets you to the bottom center with a short invulnerability window. Clear three gardens.
- **Scoring:** A chick is worth 100. Clearing a garden adds 500 times the garden number. Finishing the third adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-flicky-best`.
- **Not in v0.1:** The original arcade's exact stage layouts, sprite animation, jumping cats, sound, bonus items, and two-player mode. All three gardens use the same fenced lawn with more chicks, more cats, and faster cats.
- **Assets and credits:** No external assets. The fenced lawn, flowers, stepping stones, birdhouse exit, Flicky, chicks, cats, particles, and banners are drawn on a canvas. This is an original small interpretation of gathering chicks and escorting the flock to an exit while cats chase.
- **What I learned:** The flock is a moving checklist: every chick gathered narrows the garden down to one job and shifts the screen from collection to delivery. The exit is a second phase, because before the last chick the garden is a collection route and after it the same garden becomes a delivery route.
- **Tuning:** Garden layouts, chick and cat counts, cat speed, player speed, catch radii, lives, and scoring live in `docs/flicky-core.js`; canvas art, garden rendering, HUD, touch controls, log, effects, best score, and result card live in `docs/flicky.js`.
