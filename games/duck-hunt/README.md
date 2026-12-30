# Duck Hunt, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/duck-hunt-core.js`](../../docs/duck-hunt-core.js), [`docs/duck-hunt.js`](../../docs/duck-hunt.js), and [`docs/duck-hunt.html`](../../docs/duck-hunt.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/duck-hunt.html`](../../docs/duck-hunt.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/duck-hunt.html
  ```

- **Controls:** Move the pointer to aim and click or tap to shoot. With the canvas focused, the arrow keys move the crosshair and Space fires. R starts a new round. The overlay's Start round begins the first duck.
- **Rules:** A round has ten ducks. Each duck gives three shells and stays in the air for a little over six seconds before flying away. A hit ends the duck; three misses let it escape. A shot hits when the crosshair is within the duck's hit radius.
- **Scoring:** A hit is worth 100 points plus 40 per unused shell, so a first-shot hit is 180 and a last-shell hit is 100. A perfect round is 1800. The best score is stored in `localStorage` under `wlmg-duck-hunt-best`.
- **Not in v0.1:** Multiple rounds, difficulty levels, clay pigeons, sound, two-player mode, and online scores.
- **Assets and credits:** No assets from the original game. Inspired by Nintendo's Duck Hunt; the sky, hills, grass, duck, dog, crosshair, and feathers here are drawn on a canvas.
- **What I learned:** The hit test is one squared distance against a radius, not a pixel mask or a projectile. The three-shell budget turns every shot into a small decision because a later hit is worth less than an early one.
- **Tuning:** Duck count, shells, hit radius, flight life, wait times, movement ranges, and scoring live in `docs/duck-hunt-core.js`; pointer/keyboard aiming, canvas art, particles, HUD, best score, and overlays live in `docs/duck-hunt.js`.
