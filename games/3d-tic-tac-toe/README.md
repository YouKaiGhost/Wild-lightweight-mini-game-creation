# 3-D Tic-Tac-Toe, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/3d-tic-tac-toe-core.js`](../../docs/3d-tic-tac-toe-core.js), [`docs/3d-tic-tac-toe.js`](../../docs/3d-tic-tac-toe.js), and [`docs/3d-tic-tac-toe.html`](../../docs/3d-tic-tac-toe.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/3d-tic-tac-toe.html`](../../docs/3d-tic-tac-toe.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/3d-tic-tac-toe.html`.
- **Controls:** Arrows or WASD move the cursor across a layer; Q/PageUp and E/PageDown move up/down a layer; Enter or Space places X; R restarts. Click/tap any cell to play it directly; Layer −/Layer + and Place X buttons work on touch.
- **Rules:** You are X and move first on a 4×4×4 board (64 cells, 76 winning lines generated from 13 canonical directions). The AI plays O after about 0.4 s: it takes an immediate win, blocks your immediate win, otherwise scores moves by line potential and a two-ply check that penalizes leaving you an immediate winning reply. Four in a row wins and scores `max(100, 1000 − 40 × your X count)`; a full-board draw scores 250; a loss scores 0. The compact record reads wins-draws-losses for the page session, and the best single-match score is stored under `wlmg-ttt-best`.
- **Not in v0.1:** The original's multiple difficulty levels, alternate board sizes, 3D rotation camera, and sound.
- **Assets and credits:** All original canvas art (four stacked tilted 4×4 layer diamonds, vertical guide lines, layer/last-move tags, cursor and win highlights, cyan X and amber O marks, particles, popups, and banners).
- **What I learned:** Generating all 76 winning lines once gives win checks, scoring, and AI a shared table, and stacked isometric planes with top-down hit testing keep all 64 cells readable and clickable without a rotating camera.
- **Tuning:** Line generation, move validation, AI scoring, records, and logs live in `docs/3d-tic-tac-toe-core.js`; projection, hit testing, cursor/keys, rendering, HUD, best score, and result card live in `docs/3d-tic-tac-toe.js`.
