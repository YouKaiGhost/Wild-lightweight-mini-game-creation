# Qix, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/qix-core.js`](../../docs/qix-core.js), [`docs/qix.js`](../../docs/qix.js), and [`docs/qix.html`](../../docs/qix.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/qix.html`](../../docs/qix.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/qix.html
  ```

- **Controls:** Move with Arrows or WASD. There is no fire button; drawing is the whole input. R starts a new game. On touch, hold a direction to move and draw.
- **Rules:** Claim 80% of the interior to clear a round. Step from claimed ground into the dark to start a trail. Return to claimed ground, or cross your own trail, to close the loop. The enclosed region that does not contain the Qix becomes claimed. The Qix roams the unclaimed room and cuts your trail on contact, costing a life and clearing the unfinished line. Three rounds, three lives.
- **Scoring:** Each claimed cell is worth 10. Clearing a round adds 300 times the round number. Finishing all three adds 1,500 plus 300 per remaining life. The best final score is stored in `localStorage` under `wlmg-qix-best`.
- **Not in v0.1:** The original two-speed draw control, Sparx enemies, moving bonus letters, more Qix behaviors, a level editor, synthesized speech, music, two-player mode, and online scores. Each round resets the room and speeds the Qix up.
- **Assets and credits:** No external assets. The board, claimed cells, trail, player, Qix, particles, and banners are drawn on a canvas. This is an original small interpretation of the draw-and-capture game.
- **What I learned:** The Qix is the eraser. Territory only counts after the loop closes, so every trail cell is a promise it can wipe out, and greed and safety share the same pencil. The second lesson is scale: a tiny loop near the border is safe and slow, while a wide loop claims more and gives the Qix more room to interrupt.
- **Tuning:** Grid size, move timing, target percentage, Qix speed, lives, and scoring live in `docs/qix-core.js`; canvas art, HUD, touch pad, log, effects, best score, and result card live in `docs/qix.js`.
