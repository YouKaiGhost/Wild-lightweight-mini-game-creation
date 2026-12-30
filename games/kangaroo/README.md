# Kangaroo, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/kangaroo-core.js`](../../docs/kangaroo-core.js), [`docs/kangaroo.js`](../../docs/kangaroo.js), and [`docs/kangaroo.html`](../../docs/kangaroo.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/kangaroo.html`](../../docs/kangaroo.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/kangaroo.html
  ```

- **Controls:** Move with Left/Right or A/D. Climb ladders with Up/Down or W/S. Punch with Space. R starts a new game. On touch, hold left/right, tap up/down at a ladder, and tap Punch.
- **Rules:** Collect every fruit and knock out every monkey in each jungle. Monkeys climb the two ladders toward the joey in the top nest; if one reaches the joey or touches the mother, you lose a life and the round resets with fruit progress kept. Clear three jungles. Three lives.
- **Scoring:** A fruit is worth 100 and a monkey knockout is worth 250. Clearing a jungle adds 500 times the level number. Finishing the third adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-kangaroo-best`.
- **Not in v0.1:** The original arcade's exact platform layouts, apple-throwing monkeys, bonus stages, music, and two-player mode. All three jungles use the same three-platform ladder tower with more fruit and monkeys.
- **Assets and credits:** No external assets. The jungle, vines, platforms, ladders, nest, joey, kangaroo, monkeys, fruit, particles, and banners are drawn on a canvas. This is an original small interpretation of protecting the joey while collecting fruit.
- **What I learned:** The joey is a second objective: collecting fruit pulls the mother away from the nest while monkeys keep climbing, so the route has to keep returning to the top. Ladders turn three flat lanes into a small vertical maze, where every rescue route is a choice about which ladder is worth the detour.
- **Tuning:** Jungle fruit and monkey layouts, monkey speeds, climb times, movement speed, punch range and cooldown, lives, and scoring live in `docs/kangaroo-core.js`; canvas art, platforms, ladders, characters, fruit, HUD, touch pad, log, effects, best score, and result card live in `docs/kangaroo.js`.
