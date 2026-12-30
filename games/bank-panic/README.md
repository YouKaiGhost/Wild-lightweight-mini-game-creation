# Bank Panic, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/bank-panic-core.js`](../../docs/bank-panic-core.js), [`docs/bank-panic.js`](../../docs/bank-panic.js), and [`docs/bank-panic.html`](../../docs/bank-panic.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/bank-panic.html`](../../docs/bank-panic.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/bank-panic.html
  ```

- **Controls:** Move between the three doors with Left/Right or A/D. Press Space to shoot the door in front of you. R starts a new game. On touch, tap Left/Right and Fire.
- **Rules:** Shoot bandits before their timer runs out; shooting a customer costs a life. Doors open faster each stage. Clear the bandit quota on three stages. Three lives.
- **Scoring:** A bandit is worth 100 and a customer who leaves safely adds 25. Clearing a stage adds 400 times the stage number. Finishing all three adds 1,800 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-bank-panic-best`.
- **Not in v0.1:** The original door timing, side-scrolling escape, bonus rounds, music, two-player mode, and online scores. All three stages reuse the same three-door gallery with faster doors.
- **Assets and credits:** No external assets. The saloon wall, doors, sheriff, bandits, customers, muzzle flashes, particles, and banners are drawn on a canvas. This is an original small interpretation of the three-door target gallery.
- **What I learned:** Recognition is the skill. The shooting is instant; deciding who to shoot is the actual test, and one wrong target costs a life. The other lesson is that three doors create a sweep: with one door the game is reaction, but with three it is a route, and the player is always deciding which door can wait.
- **Tuning:** Door timing and bandit odds, quota, lives, and scoring live in `docs/bank-panic-core.js`; canvas art, HUD, touch pad, log, effects, best score, and result card live in `docs/bank-panic.js`.
