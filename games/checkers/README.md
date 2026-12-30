# Checkers, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/checkers-core.js`](../../docs/checkers-core.js), [`docs/checkers.js`](../../docs/checkers.js), and [`docs/checkers.html`](../../docs/checkers.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/checkers.html`](../../docs/checkers.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/checkers.html
  ```

- **Controls:** Click your piece, then a highlighted destination. R starts a new game. On touch, tap your piece, then the target square.
- **Rules:** You are cyan and move upward; the AI is gold and moves downward. Men move one diagonal square forward and capture by jumping an adjacent enemy into the empty square beyond. Captures are forced. If the same piece can jump again, it must continue, and it keeps the turn until the chain ends. Reaching the far row promotes a man to a king, which moves and captures in all four diagonal directions.
- **Ending:** A side with no pieces or no legal move loses. If both sides are stuck, the game is a draw. A draw is also declared after 60 plies without a capture.
- **AI:** The AI always takes a capture when one is available, preferring the most valuable piece. Otherwise it advances, avoids handing the player an immediate capture, and prefers kings and the back row.
- **Scoring:** Your score is the number of AI pieces you captured. The best score is stored in `localStorage` under `wlmg-checkers-best`.
- **Not in v0.1:** Difficulty levels, deeper search, undo, move history, and online leaderboards.
- **Assets and credits:** No assets from the original game. Checkers is a traditional game with many regional variants; the board, discs, crowns, and markers here are drawn on a canvas.
- **What I learned:** Forced captures are cleanest as a filter on move generation: collect every capture, and if the list is non-empty, discard the quiet moves. Multi-jumps then become a small turn loop instead of a special case in the UI.
- **Tuning:** Board size, forced-capture rules, promotion, draw counter, AI scoring, and win checks live in `docs/checkers-core.js`; canvas art, selection/hover, AI delay, best score, HUD, and overlays live in `docs/checkers.js`.
