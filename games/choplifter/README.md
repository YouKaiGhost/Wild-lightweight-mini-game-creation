# Choplifter, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/choplifter-core.js`](../../docs/choplifter-core.js), [`docs/choplifter.js`](../../docs/choplifter.js), and [`docs/choplifter.html`](../../docs/choplifter.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/choplifter.html`](../../docs/choplifter.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/choplifter.html
  ```

- **Controls:** Arrow keys or WASD fly the helicopter. On touch, hold the direction pad. Landing is automatic when the helicopter touches the ground. R starts a new mission.
- **Rules:** Rescue all 8 hostages. Land on the ground near a hostage cluster to pick up up to 4, then land on the base pad on the left to drop them. The helicopter has 100 health; tanks fire aimed shells when you are away from the base. A hit costs 18 health. Reach 0 and the mission ends.
- **Scoring:** The result is the rescue time. The fastest complete rescue is stored in `localStorage` under `wlmg-choplifter-best`.
- **Not in v0.1:** Multiple levels, hostage followers, fuel, destroyable tanks, extra enemy types, sound, and online scores.
- **Assets and credits:** No external assets. The sky, hills, base, hostages, tanks, helicopter, shells, and dust are drawn on a canvas. This is an original small interpretation of the rescue loop.
- **What I learned:** Flying is only transit; the game changes state when the helicopter lands near a cluster or the base. Carrying four at a time turns eight hostages into two trips, which is what makes the base, the clusters, and the tank fire into one route-planning problem.
- **Tuning:** World size, ground height, capacity, hostage count, acceleration, drag, tank range, shell speed, damage, and rescue radius live in `docs/choplifter-core.js`; canvas art, rotor animation, particles, direction pad, HUD, best time, and overlays live in `docs/choplifter.js`.
