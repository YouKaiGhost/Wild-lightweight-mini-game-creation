# Pool, but tiny

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/pool-core.js`](../../docs/pool-core.js), [`docs/pool.js`](../../docs/pool.js), and [`docs/pool.html`](../../docs/pool.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/pool.html`](../../docs/pool.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/pool.html
  ```

- **Controls:** You play solo. Drag away from the cue ball and release; farther pull means more power. On a keyboard, Left/Right arrows (or A/D) aim, Up/Down (or W/S) set power, Space shoots, and R starts a new game.
- **Rules:** Clear all six object balls from a compact four-by-three table with six pockets. Every shot is counted. A scratch pockets the cue ball, respawns it at the head spot, and adds one penalty shot. Finish in as few shots as possible; the best score is stored in `localStorage` under `wlmg-pool-best-shots`.
- **Physics:** Fixed 240 Hz simulation with rolling friction, equal-mass elastic ball collisions, cushion restitution, six circular pocket zones, and an aim raycast. No spin, no jump shots, and no ball-in-hand placement.
- **Not in v0.1:** 8-ball/9-ball rules, an opponent or AI, spin/English, ball-in-hand, sound, and multi-table progression.
- **Assets and credits:** None. The table, balls, pockets, cue, and aim line are drawn on a canvas.
- **What I learned:** Small fixed steps make fast balls predictable. A 20-pixel ball moving at 1,150 units per second advances under five pixels per 1/240-second step, so pair collisions stay stable. Equal-mass collisions are mostly a normal-vector impulse; positional overlap correction is what keeps the rack from sticking together. Pockets are easier as six circles checked before the cushion, and the cue ball needs its own respawn rule so a scratch does not end the run.
- **Tuning:** Table size, pockets, friction, collision constants, rack layout, cue respawn, and raycast live in `docs/pool-core.js`; pointer/keyboard input, power, score, and rendering live in `docs/pool.js`.
