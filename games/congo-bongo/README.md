# Congo Bongo, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/congo-bongo-core.js`](../../docs/congo-bongo-core.js), [`docs/congo-bongo.js`](../../docs/congo-bongo.js), and [`docs/congo-bongo.html`](../../docs/congo-bongo.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/congo-bongo.html`](../../docs/congo-bongo.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/congo-bongo.html
  ```

- **Controls:** Move with Arrows or WASD across the isometric grid. R starts a new game. On touch, hold a direction to climb.
- **Rules:** Reach the golden idol at the top of the isometric jungle. Coconuts roll down the lanes and cost a life on contact; you respawn at the bottom with a short shield. Bananas are optional points. Clear three stages with more coconuts each time. Three lives.
- **Scoring:** A banana is worth 100, and clearing a stage adds 500 times the stage number. Finishing all three adds 1,500 plus 300 per remaining life. The best final score is stored in `localStorage` under `wlmg-congo-bongo-best`.
- **Not in v0.1:** The original multi-screen route, monkeys, lily pads, and bonus rounds; music, two-player mode, and online scores. All three stages reuse the same diamond grid with more hazards.
- **Assets and credits:** No external assets. The isometric platforms, vines, explorer, coconuts, bananas, idol, particles, and banners are drawn on a canvas. This is an original small interpretation of the isometric jungle climb.
- **What I learned:** The diagonal is the path. An isometric grid makes a simple four-way climb feel like a route through a diamond, and the projection is doing as much work as the maze. The other lesson is that rolling hazards are a metronome: the coconuts keep a beat down each lane, and learning the beat is the difference between a panic climb and a planned one.
- **Tuning:** Grid size, hole and banana layout, movement timing, hazard count and speed, lives, and scoring live in `docs/congo-bongo-core.js`; canvas art, HUD, touch pad, log, effects, best score, and result card live in `docs/congo-bongo.js`.
