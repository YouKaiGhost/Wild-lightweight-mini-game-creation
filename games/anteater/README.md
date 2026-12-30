# Anteater, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/anteater-core.js`](../../docs/anteater-core.js), [`docs/anteater.js`](../../docs/anteater.js), and [`docs/anteater.html`](../../docs/anteater.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/anteater.html`](../../docs/anteater.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/anteater.html
  ```

- **Controls:** Move with the arrow keys or WASD. Press Space to shoot the tongue in the direction of your last movement. R starts a new game. On touch, hold the arrows and tap Tongue.
- **Rules:** Eat every ant in the tunnel nest. The tongue pierces up to five open tunnel cells and stops at dirt walls. Spiders wander the tunnels; touching one costs one of three lives and resets positions, but eaten ants stay eaten. Clear three nests.
- **Scoring:** An ant is worth 50. Clearing a nest adds 500 times the nest number. Finishing the third adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-anteater-best`.
- **Not in v0.1:** The original arcade's exact tunnel layouts, tongue animation frames, enemy bugs, music, bonus items, and two-player mode. All three nests use the same tunnel-grid tongue rules with more ants, spiders, and faster wandering.
- **Assets and credits:** No external assets. The dirt tunnels, tunnel blocks, ants, spiders, anteater, tongue, particles, and banners are drawn on a canvas. This is an original small interpretation of a long tongue eating through tunnel ants.
- **What I learned:** The tongue makes direction matter: because it travels only in the last movement direction, lining up ants is part of movement, and the player is always choosing both a position and a future shot. Tunnels turn range into a route, because walls cut the tongue short and the best shot is often one tunnel over.
- **Tuning:** Nest layouts, ant counts, spider counts and step times, tongue range and cooldown, lives, and scoring live in `docs/anteater-core.js`; canvas art, tunnel rendering, HUD, touch controls, log, effects, best score, and result card live in `docs/anteater.js`.
