# Donkey Kong Jr., but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/donkey-kong-jr-core.js`](../../docs/donkey-kong-jr-core.js), [`docs/donkey-kong-jr.js`](../../docs/donkey-kong-jr.js), and [`docs/donkey-kong-jr.html`](../../docs/donkey-kong-jr.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/donkey-kong-jr.html`](../../docs/donkey-kong-jr.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/donkey-kong-jr.html
  ```

- **Controls:** Climb up/down with Up/Down or W/S. Switch between the four vines with Left/Right or A/D. R starts a new game. On touch, hold the up/down arrows and tap left/right to switch.
- **Rules:** Collect every key in the tower. The cage on the third vine opens when no keys remain; reach it to clear the tower. Snapjaws patrol the horizontal branch rows, so climb above or below their line. A hit costs one of three lives and returns Junior to the bottom, but collected keys stay collected. Clear three towers.
- **Scoring:** Each key is worth 100. Clearing a tower adds 500 times the tower number. Finishing tower three adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-donkey-kong-jr-best`.
- **Not in v0.1:** The original multi-screen chain layouts, moving platforms, bird enemies, music, bonus items, and two-player mode. All three towers use the same four-vine grid with more keys, faster Snapjaws, and extra patrol rows.
- **Assets and credits:** No external assets. The jungle, vines, leaves, branches, Snapjaws, keys, cage, Donkey Kong, Junior, particles, and banners are drawn on a canvas. This is an original small interpretation of climbing vines, collecting keys, and freeing Donkey Kong.
- **What I learned:** Hazards live on rows: Snapjaws make horizontal branches dangerous, so vertical movement is the dodge, and the vine grid makes each threat readable as a line you can leave. The last key also reverses the goal: while keys remain the route is a collection tour; once the last key is taken, the cage turns the same vines into a final ascent.
- **Tuning:** Tower key counts, Snapjaw counts and speeds, climb speed, vine-switch cooldown, cage position, lives, and scoring live in `docs/donkey-kong-jr-core.js`; canvas art, jungle themes, vine and branch rendering, cage and Snapjaw art, HUD, touch pad, log, effects, best score, and result card live in `docs/donkey-kong-jr.js`.
