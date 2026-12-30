# Donkey Kong, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/donkey-kong-core.js`](../../docs/donkey-kong-core.js), [`docs/donkey-kong.js`](../../docs/donkey-kong.js), and [`docs/donkey-kong.html`](../../docs/donkey-kong.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/donkey-kong.html`](../../docs/donkey-kong.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/donkey-kong.html
  ```

- **Controls:** Move with Left/Right or A/D. Stand near a ladder and press Up/Down or W/S to change floors. Press Space or Enter to jump; the Jump button does the same on touch. R starts a new game. On touch, hold left/right, tap up/down at a ladder, and tap Jump.
- **Rules:** Climb four girders to reach Pauline at the top right. A gorilla throws barrels from the top girder. Barrels roll across girders, drop off the edges to the next floor, and some take a ladder down. Touch a barrel while grounded and you lose one of three lives and restart at the bottom; jumping clears a barrel and scores. Reaching Pauline clears the tower. Clear three towers.
- **Scoring:** Jumping over a barrel is worth 50. Clearing a tower adds 500 times the tower number. Finishing the third adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-donkey-kong-best`.
- **Not in v0.1:** The original arcade's exact girder layouts, cement pies, fires, hammers, Pauline's messages, music, and two-player mode. All three towers use the same four-girder tower with more barrels, faster barrels, and a shorter spawn interval.
- **Assets and credits:** No external assets. The night site, stars, girders, ladders, gorilla, Pauline, barrels, jumper, particles, and banners are drawn on a canvas. This is an original small interpretation of climbing girders and jumping barrels to rescue Pauline.
- **What I learned:** Ladders turn a platform into a route: a ladder is safe only when the next girder is clear, so climbing is a choice about when to leave a floor, not just where to go. Jumping makes hazards part of scoring: a barrel is dangerous while it touches you, but jumping it turns the same object into points and a timing test.
- **Tuning:** Tower layouts, barrel counts and speeds, spawn intervals, ladder positions, jump time, player speed, lives, and scoring live in `docs/donkey-kong-core.js`; canvas art, girder and character rendering, HUD, touch controls, log, effects, best score, and result card live in `docs/donkey-kong.js`.
