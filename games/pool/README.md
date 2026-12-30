# Pool, but tiny

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.2
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/pool-core.js`](../../docs/pool-core.js), [`docs/pool-ai.js`](../../docs/pool-ai.js), [`docs/pool.js`](../../docs/pool.js), and [`docs/pool.html`](../../docs/pool.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/pool.html`](../../docs/pool.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/pool.html
  ```

- **Controls:** Drag away from the cue ball and release; farther pull means more power. On a keyboard, Left/Right arrows (or A/D) aim, Up/Down (or W/S) set power, Space shoots, and R starts a new game.
- **Modes:**
  - **Practice:** the six-ball drill. Clear all six object balls in as few shots as possible. A scratch respawns the cue ball and adds one penalty shot. The best score is stored in `localStorage` under `wlmg-pool-best-shots`.
  - **VS AI:** a full 15-ball rack with simplified 8-ball rules. You are solids (1–7), the AI is stripes (9–15), and the 8 ball is last. Pot one of your own balls to keep shooting; miss or foul and the turn passes. A scratch respawns the cue ball at the head spot. Potting the 8 before clearing your group, or on a foul, loses the match. The AI does not use ball-in-hand, called pockets, or spin.
- **AI:** Yellow-striped targets get a ghost-ball candidate for each pocket. The AI checks the cue path, the object-ball path, and the cut angle, scores the remaining options, and falls back to a safety hit when no clean pot exists. There is no deep physics lookahead or opening book.
- **Physics:** Fixed 240 Hz simulation with rolling friction, equal-mass elastic ball collisions, cushion restitution, six circular pocket zones, and aiming raycasts. No spin, jump shots, or ball-in-hand placement.
- **Not in v0.2:** Full 8-ball rules (open table, called pockets, ball-in-hand), 9-ball, spin/English, opponent difficulty levels, sound, and multi-table progression.
- **Assets and credits:** None. The table, balls, pockets, cue, and aim line are drawn on a canvas.
- **What I learned:** Small fixed steps make fast balls predictable. A 20-pixel ball moving at 1,150 units per second advances under five pixels per 1/240-second step, so pair collisions stay stable. The AI is a geometry problem before it is a search problem: a ghost ball behind the target gives an aim point, and two path checks remove impossible pots. When no pot is available, a safety hit keeps the turn alive.
- **Tuning:** Table size, pockets, friction, collision constants, racks, cue respawn, and raycast live in `docs/pool-core.js`; ghost-ball shot selection lives in `docs/pool-ai.js`; input, power, modes, turns, score, and rendering live in `docs/pool.js`.
