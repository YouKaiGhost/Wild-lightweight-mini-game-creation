# Cut the Rope, but tiny

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/cut-rope-core.js`](../../docs/cut-rope-core.js), [`docs/cut-rope.js`](../../docs/cut-rope.js), and [`docs/cut-rope.html`](../../docs/cut-rope.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/cut-rope.html`](../../docs/cut-rope.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/cut-rope.html
  ```

- **Controls:** Swipe across a rope to cut it. A click or tap on a rope also cuts. Arrow keys move the keyboard cutter; Space cuts at the cursor. R resets the level. [ / ] changes levels. The overlay button continues after a win or retries after a miss.
- **Rules:** Each active rope is a distance constraint between its anchor and the candy. Cutting a rope removes that constraint, so the candy swings or falls under gravity. Touch the monster to clear the level. Stars are optional collectibles; there are three per level.
- **Levels:** Three trial boards:
  1. One rope and a straight drop through three stars.
  2. Two ropes with a center monster. Cut one rope, let the candy swing, then cut the other to launch it.
  3. Three ropes with an off-center candy. The first cut may not move it; remove the right pair, swing on the left rope, and release at the right moment.
- **Cutting detail:** Cuts close to the candy knot or the anchor pin do not count. The player has to cross the rope itself. This keeps a tap on the candy from instantly clearing every rope.
- **Not in v0.1:** Additional levels, bubbles, air cushions, spikes, sound, level editor, star-best tracking, and online leaderboards.
- **Assets and credits:** No assets from the original game. Inspired by ZeptoLab's Cut the Rope; the candy, ropes, stars, monster, leaves, and background here are all drawn on a canvas.
- **What I learned:** A rope is cheap to model as a maximum-distance constraint: after integrating gravity, each active rope pulls the candy back onto a circle around its anchor. The swipe is a segment-intersection test, and the keyboard cutter is a point-to-segment distance test. The level design is mostly about where the candy is allowed to swing before the last cut.
- **Tuning:** Gravity, radii, level layouts, rope cutting, star collection, and win/loss live in `docs/cut-rope-core.js`; rendering, pointer swipes, keyboard cursor, level navigation, HUD, and overlays live in `docs/cut-rope.js`.
