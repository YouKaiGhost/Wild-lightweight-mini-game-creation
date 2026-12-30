# Hunt the Wumpus, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/wumpus-core.js`](../../docs/wumpus-core.js), [`docs/wumpus.js`](../../docs/wumpus.js), and [`docs/wumpus.html`](../../docs/wumpus.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/wumpus.html`](../../docs/wumpus.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/wumpus.html
  ```

- **Controls:** Type commands in the terminal and press Enter, or use the room buttons on the right. `go 3` moves to a connected room. `shoot 3 5 7` draws the bow and aims through connected rooms. `fire` releases, `cancel` lowers the bow, `look` repeats the warnings, `help` lists the commands, and `new` restarts. R starts a new game. On touch, use the room buttons, Draw bow, and Lower bow.
- **Rules:** The cave has twelve rooms. One holds the Wumpus, two hold pits, and two hold bats. You start at the cave mouth with three arrows and three lives. Entering a pit or the Wumpus costs a life and sends you back to the mouth. Bats drop you in a random room. Adjacent hazards give warnings but not locations. An arrow follows up to three connected rooms; if it passes through the Wumpus, you win. An arrow that loops back through your own room hits you.
- **Scoring:** Killing the Wumpus scores `200 + 50 × arrows left + 50 × lives left`. The best score is stored in `localStorage` under `wlmg-wumpus-best`.
- **Not in v0.1:** A moving Wumpus, a persistent cave map, room descriptions, sound, and online leaderboards.
- **Assets and credits:** No assets from the original game. Inspired by Gregory Yob's Hunt the Wumpus; the cave graph, room scan, terminal, and hunter marker here are drawn with canvas and DOM.
- **What I learned:** A command loop is an interface, not a text box. The parser, the clickable room buttons, and the hidden-map reveal all share the same state. Once the command layer exists, the map can be as small as twelve rooms and still feel like exploration.
- **Tuning:** The cave graph, hazard placement, arrow path length, lives, warnings, and scoring live in `docs/wumpus-core.js`; the cave scan, terminal, keyboard/touch input, best score, HUD, and overlays live in `docs/wumpus.js`.
