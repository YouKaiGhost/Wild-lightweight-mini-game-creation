# Zork, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/zork-core.js`](../../docs/zork-core.js), [`docs/zork.js`](../../docs/zork.js), and [`docs/zork.html`](../../docs/zork.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/zork.html`](../../docs/zork.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/zork.html
  ```

- **Controls:** Type a command in the bar or use the side-panel buttons. Commands include `look`, `go north`, `take key`, `use lamp`, `drop lamp`, `inventory`, `help`, and `restart`. Directions accept `north/south/east/west/up/down` or `n/s/e/w/u/d`.
- **Rules:** Explore seven cave rooms, find the silver key, light the brass lamp, unlock the vault door, and take the jewel. Taking the jewel starts an 8-turn cave-in. Get back to the trailhead before the countdown reaches zero. Looking around, checking the pack, and asking for help do not consume a turn.
- **Scoring:** A successful escape scores 1,000 points plus 100 for each cave-in turn left, minus 5 per turn spent. The best final score is stored in `localStorage` under `wlmg-zork-best`.
- **Not in v0.1:** A general-purpose parser, NPCs, combat, save files, a larger cave, hidden treasure beyond the jewel, sound, and online scores.
- **Assets and credits:** No external assets. The room scenes, cave map, jewel, door, lamp glow, and dust are drawn on canvases. This is an original small interpretation of the room-and-parser adventure loop, not a reproduction of the original game's map or text.
- **What I learned:** A room is a promise about exits and items, and the parser is the interface. Clear errors and short aliases matter more than a long vocabulary.
- **Tuning:** Rooms, exits, items, the cave-in length, and the scoring formula live in `docs/zork-core.js`; canvas scenes, map, transcript, command bar, quick buttons, best score, and result card live in `docs/zork.js`.
