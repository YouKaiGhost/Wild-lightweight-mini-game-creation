# Bosconian, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/bosconian-core.js`](../../docs/bosconian-core.js), [`docs/bosconian.js`](../../docs/bosconian.js), and [`docs/bosconian.html`](../../docs/bosconian.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/bosconian.html`](../../docs/bosconian.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/bosconian.html
  ```

- **Controls:** Move with Arrows or WASD. Your last direction is your aim. Hold Space to fire. R starts a new game. On touch, hold a direction to move or aim, and hold Fire.
- **Rules:** Destroy five space stations in each sector. The world wraps, so enemies and stations can come from any side; a radar strip shows their positions around you. Fighters chase and shoot; stations also fire when you get close. A station takes three hits. Clear three sectors. Three lives.
- **Scoring:** A fighter is worth 100 and a station 500. Clearing a sector adds 500 times the sector number. Finishing all three adds 1,500 plus 300 per remaining life. The best final score is stored in `localStorage` under `wlmg-bosconian-best`.
- **Not in v0.1:** The original formation AI, spy ships, the full station layouts, synthesized speech, music, two-player mode, and online scores. The three sectors reuse the same rules with more fighters and faster station fire.
- **Assets and credits:** No external assets. The star field, stations, fighters, player ship, shots, radar, particles, and banners are drawn on a canvas. This is an original small interpretation of the radar-and-station shooter.
- **What I learned:** The radar is the map. The cockpit shows what is close; the radar shows what matters next, and deciding which one to trust is the whole navigation problem. The other lesson is that stations make you commit: three hits turn every attack into a small promise, so the sector is cleared by finishing something rather than by moving.
- **Tuning:** World size, station count and health, fighter speed and fire, lives, and scoring live in `docs/bosconian-core.js`; canvas art, radar, HUD, touch pad, log, effects, best score, and result card live in `docs/bosconian.js`.
