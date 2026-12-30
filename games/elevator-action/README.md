# Elevator Action, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/elevator-action-core.js`](../../docs/elevator-action-core.js), [`docs/elevator-action.js`](../../docs/elevator-action.js), and [`docs/elevator-action.html`](../../docs/elevator-action.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/elevator-action.html`](../../docs/elevator-action.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/elevator-action.html
  ```

- **Controls:** Move with Left/Right or A/D. Stand at a lift shaft and press Up/Down to change floors. Press Space to shoot in the direction you face. R starts a new game. On touch, hold left/right, tap up/down at a lift, and tap Shoot.
- **Rules:** Collect every document in the building. The exit opens at the bottom left once all documents are secured. Enemy agents patrol floors and fire horizontally; their shots cost one of three lives. Player bullets knock agents out. Clear three buildings.
- **Scoring:** A document is worth 100 and an agent knockout is worth 250. Clearing a building adds 500 times the building number. Finishing the third adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-elevator-action-best`.
- **Not in v0.1:** The original arcade's exact elevator cars, doors, crouching, music, bonus items, and two-player mode. All three buildings use the same three-floor lift tower with more documents and agents.
- **Assets and credits:** No external assets. The tower, floors, lift shafts, cars, documents, spy, agents, bullets, exit, particles, and banners are drawn on a canvas. This is an original small interpretation of lift routing and document collection under fire.
- **What I learned:** The elevator is a door you can stand in: changing floors is a route choice and a pause, giving the player a way to leave a dangerous floor without leaving the building. Documents make the tower a checklist, and the exit turns that checklist into one last descent.
- **Tuning:** Building layouts, document counts, agent counts and speeds, player and bullet speeds, lift timing, lives, and scoring live in `docs/elevator-action-core.js`; canvas art, building rendering, HUD, touch controls, log, effects, best score, and result card live in `docs/elevator-action.js`.
