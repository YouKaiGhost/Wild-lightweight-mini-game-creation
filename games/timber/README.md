# Timber, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/timber-core.js`](../../docs/timber-core.js), [`docs/timber.js`](../../docs/timber.js), and [`docs/timber.html`](../../docs/timber.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/timber.html`](../../docs/timber.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/timber.html
  ```

- **Controls:** Chop left with Left or A, and right with Right or D. R starts a new game. On touch, tap the lit Chop button and alternate sides.
- **Rules:** The next side is always the opposite of the last chop. A wrong-side chop costs 0.8 seconds. Every fourth chop can spawn a beehive on one side; chopping into it costs 1.25 seconds. Fell each tree before its timer runs out. A timeout costs one of three lives and resets the current tree. Clear three trees.
- **Scoring:** Each chop is worth 25. Felling a tree adds 400 times the tree number plus 10 points per remaining second. Finishing the third tree adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-timber-best`.
- **Not in v0.1:** The original arcade cabinet's exact tree count, bonus timer presentation, music, and two-player mode. All three trees use the same alternating-chop loop with more chops, more time pressure, and periodic beehive hazards.
- **Assets and credits:** No external assets. The forest, tree, notches, lumberjacks, axes, beehive, bees, chips, timer, particles, and banners are drawn on a canvas. This is an original small interpretation of alternating chops against a timer.
- **What I learned:** Alternation is a rhythm, not a choice: the next side is always the opposite, so the decision is tempo, not direction. The clock is the level: each tree is the same loop with a tighter allowance, and leftover seconds turn directly into bonus score.
- **Tuning:** Tree sizes and time limits, chop and wrong-side cooldowns, time penalties, beehive frequency and duration, lives, and scoring live in `docs/timber-core.js`; canvas art, tree themes, notches, lumberjack swing animation, HUD, Chop buttons, timer bar, log, effects, best score, and result card live in `docs/timber.js`.
