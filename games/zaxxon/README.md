# Zaxxon, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/zaxxon-core.js`](../../docs/zaxxon-core.js), [`docs/zaxxon.js`](../../docs/zaxxon.js), and [`docs/zaxxon.html`](../../docs/zaxxon.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/zaxxon.html`](../../docs/zaxxon.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/zaxxon.html
  ```

- **Controls:** Move left and right with Left/Right or A/D. Climb and dive with Up/Down or W/S. Hold Space to fire. R starts a new game. On touch, hold the direction pad and Fire.
- **Rules:** The fortress scrolls toward you. Low walls can be flown over at a higher altitude; high walls need a higher altitude or shots; towers must be shot or dodged. Turrets fire back. Fuel pods only refuel at mid altitude. Reach the end of three sectors. Three lives.
- **Scoring:** Targets are worth 50–150. Clearing a sector adds 500 times the sector number. Finishing all three adds 2,000 plus 300 per remaining life. Fuel drains constantly and refills from pods at mid altitude. The best final score is stored in `localStorage` under `wlmg-zaxxon-best`.
- **Not in v0.1:** The original full 3D fortress, enemy fighters, the robot boss, synthesized speech, music, two-player mode, and online scores. All three sectors reuse the same ground grid and target set with faster scrolling.
- **Assets and credits:** No external assets. The isometric grid, fortress blocks, turrets, fuel pods, ship, shadow, shots, particles, and banners are drawn on a canvas. This is an original small interpretation of the altitude-and-shadow fortress run.
- **What I learned:** The shadow is the truth. The ship stands higher as it climbs, but the shadow stays on the ground, so reading the gap between them is the whole altitude skill and it makes a flat screen feel like a third dimension. The other lesson is that fuel is the clock: the sector has a distance goal, but fuel decides whether the player can afford to chase points, so every pod is a negotiation between finishing and scoring.
- **Tuning:** Ground speed, obstacle types and heights, fuel drain, sector length, lives, and scoring live in `docs/zaxxon-core.js`; canvas art, HUD, touch pad, log, effects, best score, and result card live in `docs/zaxxon.js`.
