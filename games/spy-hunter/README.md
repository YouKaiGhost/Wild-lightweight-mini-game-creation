# Spy Hunter, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/spy-hunter-core.js`](../../docs/spy-hunter-core.js), [`docs/spy-hunter.js`](../../docs/spy-hunter.js), and [`docs/spy-hunter.html`](../../docs/spy-hunter.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/spy-hunter.html`](../../docs/spy-hunter.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/spy-hunter.html
  ```

- **Controls:** Left/Right or A/D steer. Up/W accelerates; Down/S brakes. Space or F fires. O or Shift drops an oil slick ahead of the car. R starts a new run. On touch, hold ◀ or ▶ to steer, hold Fire to shoot, and tap Oil to drop a slick; the car keeps its base speed.
- **Rules:** Drive a four-lane highway. Traffic approaches from the top; shoot it or steer around it. A collision costs one of three lives and grants a short invulnerability window. Green weapons vans can be collected by driving into them: they add 500 points, twin guns for 12 seconds, and two oil slicks. Oil is limited; each slick spins out traffic that crosses it. The run ends when all three lives are gone.
- **Scoring:** Destroyed traffic and spun-out cars add points, and distance adds one point per 10 metres. The best final score is stored in `localStorage` under `wlmg-spy-hunter-best`.
- **Not in v0.1:** Branching roads, boats, helicopters, missiles, smoke screens, enemy weapons, sound, and online scores.
- **Assets and credits:** No external assets. The highway, shoulders, trees, cars, van, bullets, oil slicks, and particles are drawn on a canvas. This is an original small interpretation of the highway chase.
- **What I learned:** Each lane is a small budget: the player spends it by steering into or out of a gap, and the throttle changes how quickly the gaps arrive. The weapons van turns a survival tool into a route decision.
- **Tuning:** Lane count, player speed, acceleration, lives, oil capacity, twin-gun time, enemy speeds, spawn rate, level distance, and scoring live in `docs/spy-hunter-core.js`; canvas art, HUD, touch controls, effects, best score, and overlays live in `docs/spy-hunter.js`.
