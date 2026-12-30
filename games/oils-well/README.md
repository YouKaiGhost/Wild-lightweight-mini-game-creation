# Oil's Well, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/oils-well-core.js`](../../docs/oils-well-core.js), [`docs/oils-well.js`](../../docs/oils-well.js), and [`docs/oils-well.html`](../../docs/oils-well.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/oils-well.html`](../../docs/oils-well.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/oils-well.html`.
- **Controls:** Arrow keys or WASD move the drill bit; hold Space to retract; R restarts. On touch, use the four arrow buttons and hold Retract.
- **Rules:** Clear three oil fields (Backyard Seam, Copper Basin, Deep Reservoir) with 3 drill bits. Each 15×11 field is six horizontal tunnels joined by vertical shafts (12, 14, and 16 oil pellets worth 10 points each). The drill steps every 0.14 s and retracts every 0.055 s; the pipeline follows its path, cannot self-cross or double back, and is capped at 24, 28, or 32 segments. A field clears only after every pellet is collected and the bit is fully retracted to the rig. Pressure is 100 at the rig and drains at 4.5, 5.5, or 6.5 per second underground; returning to the rig refills it, and reaching 0 snaps the line and costs a bit. Mines (1, 2, and 3) destroy the bit; Oozies (1, then 2, then 2) cut any pipeline they touch but are eaten by the bit for `20 + 15 × grid row index` (50–170) and respawn after 2 s. After a hit, the bit returns to the rig with collected oil kept, mines re-armed, Oozies reset, and pressure refilled. Each field awards 500 points; clearing all three adds 1,000 plus 300 per remaining bit. Best score is stored under `wlmg-oils-well-best`.
- **Not in v0.1:** The original's eight fields, three speed settings, two-player mode, goblets and petromins, and sound.
- **Assets and credits:** All original canvas art (day, sunset, and night surface strips, derrick, storage tank, barrels, rock cross-section, six tunnels and shafts, glowing oil pellets, armed mines, green Oozies, pipeline with joints, drill bit, particles).
- **What I learned:** A pipeline that follows the drill and cannot self-cross turns retracting into the real steering verb, and a pressure gauge that refills only at the surface makes the trip home part of every route instead of an afterthought.
- **Tuning:** Field layouts, movement intervals, pressure, hazards, scoring, lives, and events live in `docs/oils-well-core.js`; rendering, HUD, input, log, effects, best score, and result card live in `docs/oils-well.js`.
