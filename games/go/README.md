# Go, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/go-core.js`](../../docs/go-core.js), [`docs/go-ai.js`](../../docs/go-ai.js), [`docs/go.js`](../../docs/go.js), and [`docs/go.html`](../../docs/go.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/go.html`](../../docs/go.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/go.html
  ```

- **Controls:** You play black. Click or tap an intersection to place a stone. Arrow keys move the cursor; Enter or Space places a stone. P passes, U undoes your last turn, and R starts a new game.
- **Boards:** 9 × 9 by default, with 13 × 13 and 19 × 19 available in the panel. Changing the size starts a new game.
- **Rules:** Groups, liberties, captures, suicide rejection, and a simple ko point. A pass hands the turn over; two consecutive passes end the game. Area scoring counts stones plus empty regions surrounded by only one colour. White receives 7.5 komi.
- **AI:** White is a one-ply heuristic engine. It looks at empty points within two intersections of existing stones, simulates each legal move, and scores captures, saved groups in atari, opponent groups under pressure, liberties, connections, star points, and the first line. It skips its own eyes and passes when no move looks useful. It is a casual opponent, not a strong Go engine.
- **Scoring limit:** Dead stones are not marked or removed. The final score uses the stones left on the board, so both players should pass when the position is settled. There is no superko, byo-yomi, handicap, or territory marking phase.
- **Not in v0.1:** Stronger search, life-and-death reading, dead-stone marking, superko, byo-yomi, handicap, local two-player mode, and saved games.
- **Assets and credits:** None. The board, grid, star points, stones, and markers are drawn on a canvas.
- **What I learned:** Captures are not a special case bolted onto placement; they fall out of the same group search. After a stone lands, flood-filling neighbouring enemy groups and removing the ones with zero liberties also gives the ko test for free: a single captured stone plus a single-stone group with one liberty creates the forbidden point. `aspect-ratio` on the outer board is not enough for a grid; the renderer still has to know where every intersection is, which is why the canvas keeps one logical coordinate system and maps pointer input into it.
- **Tuning:** Board rules, captures, ko, and scoring live in `docs/go-core.js`; the move heuristic lives in `docs/go-ai.js`; canvas drawing, input, undo, board sizes, and UI state live in `docs/go.js`.
