# Tapper, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/tapper-core.js`](../../docs/tapper-core.js), [`docs/tapper.js`](../../docs/tapper.js), and [`docs/tapper.html`](../../docs/tapper.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/tapper.html`](../../docs/tapper.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/tapper.html
  ```

- **Controls:** Slide between the four lanes with Left/Right or A/D. Press Space to serve the nearest customer in your lane. R starts a new game. On touch, tap the arrow buttons to change lanes and tap Serve.
- **Rules:** Serving empties your mug. Wait at the left tap (lane 1) for about a third of a second and it refills automatically. Regular customers need one mug; rowdy customers need two and move faster. If any customer reaches the bar, you lose one of three lives and everyone is pushed back a little. Clear three waves.
- **Scoring:** Finishing a regular customer is worth 100. A rowdy customer is worth 50 for the first mug and 150 for the second. Clearing a wave adds 500 times the wave number. Finishing wave three adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-tapper-best`.
- **Not in v0.1:** The original bar layouts, mini-games between waves, exact customer patterns, music, bonus items, and two-player mode. All three waves use the same four-lane bar with more customers, more rowdy guests, and faster walking.
- **Assets and credits:** No external assets. The saloon wall, bottle shelves, lanes, bar counter, tap, mugs, bartender, customers, rocs-free canvas effects, and banners are drawn on a canvas. This is an original small interpretation of serving drinks down lanes while refilling at one tap.
- **What I learned:** One shared refill point makes every lane part of the same route: serving spends the mug, so the real loop is between the crowded lane and the tap. Rowdy customers add a second trip after the first mug and back off, which turns a simple serve into a decision about which lane can wait.
- **Tuning:** Wave sizes, rowdy odds, customer speeds, refill time, cooldowns, lives, and scoring live in `docs/tapper-core.js`; canvas art, mug and refill progress, bartender sliding, HUD, arrow and Serve buttons, log, effects, best score, and result card live in `docs/tapper.js`.
