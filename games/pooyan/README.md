# Pooyan, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/pooyan-core.js`](../../docs/pooyan-core.js), [`docs/pooyan.js`](../../docs/pooyan.js), and [`docs/pooyan.html`](../../docs/pooyan.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/pooyan.html`](../../docs/pooyan.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/pooyan.html
  ```

- **Controls:** Move the elevator up and down with the Up/Down arrows or W/S. Hold Space to fire arrows to the right. R starts a new game. On touch, hold an up or down button, and hold Fire.
- **Rules:** Clear three waves by shooting a quota of wolves (8, 10, 12). Wolves rise on balloons, sway left and right, and throw rocks at the elevator. A rock or a wolf reaching the top costs a life. Arrows can also cancel rocks. The elevator is your only aiming control. Three lives.
- **Scoring:** A wolf is worth 100, a canceled rock 20, and clearing a wave 300 times the wave number. Finishing all three adds 1,500 plus 300 per remaining life. The best final score is stored in `localStorage` under `wlmg-pooyan-best`.
- **Not in v0.1:** The original bonus stages, wolf waves with different balloon types, the full enemy roster, music, two-player mode, and online scores. The three waves reuse the same cliff with larger quotas and faster climb.
- **Assets and credits:** No external assets. The night sky, moon, cliff, elevator, pig archer, wolves, balloons, arrows, rocks, particles, and banners are drawn on a canvas. This is an original small interpretation of the elevator-defense game.
- **What I learned:** Height is the aim. The bow only points one way, so the elevator does the aiming, and moving up and down is both dodging and target selection. The other lesson is that the cliff is the clock: every wolf is a small countdown toward the top, so the wave is about keeping the number of climbers under control rather than clearing the screen.
- **Tuning:** Elevator bounds and speed, wolf spawn and climb rates, rock speed, quotas, lives, and scoring live in `docs/pooyan-core.js`; canvas art, HUD, touch controls, log, effects, best score, and result card live in `docs/pooyan.js`.
