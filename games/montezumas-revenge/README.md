# Montezuma's Revenge, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/montezuma-core.js`](../../docs/montezuma-core.js), [`docs/montezuma.js`](../../docs/montezuma.js), and [`docs/montezuma.html`](../../docs/montezuma.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/montezuma.html`](../../docs/montezuma.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/montezuma.html`.
- **Controls:** Left/Right or A/D moves, Space/Up/W jumps, R restarts. On touch, hold ◀/▶ and tap Jump.
- **Rules:** Clear three single-screen pyramid rooms with 3 lives. Each room has sandstone ledges 100 units apart (jump apex about 120), a golden key (400 points) that unlocks the door, 2 gems (300 points each; 6 total), rolling skulls that patrol fixed routes, and fixed floor spikes. Doors refuse to open without the room's key. Clearing rooms 1 and 2 awards 500 points each and loads the next room with an 0.8 s invulnerability; escaping room 3 adds 1,200 plus 300 per remaining life. Touching a skull or spikes costs a life and respawns you at the room start with 1.5 s of invulnerability. Keys and hazards reset per room; score, lives, and collected gems carry over. Best score is stored under `wlmg-montezuma-best`.
- **Not in v0.1:** The original's larger pyramid, ladders and ropes, moving walls, fire beams, inventory items, and sound.
- **Assets and credits:** All original canvas art (torch-lit stone chambers, sandstone platforms, glyph doors, keys, gems, rolling skulls, spikes, fedora explorer, particles).
- **What I learned:** Resetting the key per room while carrying score and lives forward makes each door a small finish line, and fixed patrol/spike timing turns each room into a readable rhythm problem.
- **Tuning:** Room layouts, physics, hazards, scoring, lives, and events live in `docs/montezuma-core.js`; rendering, HUD, input, log, effects, best score, and result card live in `docs/montezuma.js`.
