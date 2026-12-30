# Pipe Dream, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/pipe-dream-core.js`](../../docs/pipe-dream-core.js), [`docs/pipe-dream.js`](../../docs/pipe-dream.js), and [`docs/pipe-dream.html`](../../docs/pipe-dream.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/pipe-dream.html`](../../docs/pipe-dream.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/pipe-dream.html
  ```

- **Controls:** Click or tap a cell to place the current pipe. R rotates the current piece. U undoes the last placement. Enter or Start flow sends the water. P pauses. Arrow keys move the keyboard cursor and Space places at it. New game resets the current level.
- **Rules:** Connect the source on the left to the drain on the right. The queue shows the current piece and how many pieces remain. The timer starts on the first placement; when it reaches zero, the water starts automatically. If a pipe has a free connection, the flow stops there. Three levels.
- **Route hint:** The fixed source and drain are both on the middle row. Level 1 stays near the top of the grid; levels 2 and 3 take longer detours. Wrong placements can be undone before the flow starts.
- **Not in v0.1:** More than two openings per piece, multiple sources, obstacles, level editor, sound, and saved best times.
- **Assets and credits:** No assets from the original game. Inspired by Pipe Mania / Pipe Dream; the board, pipes, source, drain, and water are drawn on a canvas.
- **What I learned:** The flow does not need a fluid simulation. A bitmask of openings and a walk from the source is enough to test connectivity. The harder part is the placement interface: current piece, rotation, undo, and a timer that starts at the right moment.
- **Tuning:** Grid size, level paths, queue, timer, bitmask rotation, placement, undo, flow detection, and win/loss live in `docs/pipe-dream-core.js`; drawing, cell picking, preview, keyboard/touch input, HUD, and overlays live in `docs/pipe-dream.js`.
