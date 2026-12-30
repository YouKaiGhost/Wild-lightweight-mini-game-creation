# Dig Dug, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/dig-dug-core.js`](../../docs/dig-dug-core.js), [`docs/dig-dug.js`](../../docs/dig-dug.js), and [`docs/dig-dug.html`](../../docs/dig-dug.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/dig-dug.html`](../../docs/dig-dug.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/dig-dug.html
  ```

- **Controls:** Hold Arrows or WASD to dig. Face an enemy and press Space or the Pump button to inflate it. R starts a new game. On touch, hold a direction button and tap Pump; release the direction to stop.
- **Rules:** Clear three underground stages. Enemies move through dirt and tunnels; the player digs tunnels and can use them to move faster. Pumping an enemy three times pops it (Fygar takes four). Digging beneath a rock makes it fall, crushing enemies and the player alike. The digger has three lives and a short invulnerability after a hit.
- **Scoring:** Dirt gives 2 points, Pooka 100, Fygar 200, a rock crush 200 per enemy, and each stage clear adds a bonus. A finished run adds a life bonus. The best final score is stored in `localStorage` under `wlmg-dig-dug-best`.
- **Not in v0.1:** The original enemy fire, flower bonuses, layered depth, a level editor, sound, and online scores.
- **Assets and credits:** No external assets. The dirt field, tunnels, digger, Pookas, Fygars, rocks, particles, and banners are drawn on a canvas. This is an original small interpretation of the dig-and-pump arcade loop.
- **What I learned:** Digging is level design: every tunnel changes how enemies move. A rock is a trap the player sets with a small delay, which makes the environment feel like a tool.
- **Tuning:** Board size, stage count, speeds, pump range, rock timing, enemy stats, and scoring live in `docs/dig-dug-core.js`; canvas art, HUD, D-pad, pump button, log, effects, best score, and result card live in `docs/dig-dug.js`.
