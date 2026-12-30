# Othello, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/othello-core.js`](../../docs/othello-core.js), [`docs/othello.js`](../../docs/othello.js), and [`docs/othello.html`](../../docs/othello.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/othello.html`](../../docs/othello.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/othello.html
  ```

- **Controls:** Click or tap a glowing cell to place a black disc. You are black and move first. The AI answers immediately. R starts a new game.
- **Rules:** A move is legal when it traps at least one line of white discs between the new black disc and another black disc. All trapped discs flip. If a side has no legal move, the turn passes; the game ends when both sides are stuck. Most discs wins.
- **AI:** White uses a weighted one-ply heuristic: corners are good, squares next to corners are risky, flips help, and giving the player many replies is bad. It does not search deeper than one move.
- **Scoring:** Your score is the number of black discs when the game ends. The best score is stored in `localStorage` under `wlmg-othello-best`.
- **Not in v0.1:** Difficulty levels, deeper search, undo, move history, animations, and online leaderboards.
- **Assets and credits:** No assets from the original game. The board, discs, markers, and coordinates are drawn on a canvas. Othello is a trademark of its owners; this is an unaffiliated small recreation.
- **What I learned:** Legal moves and flips are the same eight-direction scan. Once that function exists, the AI is only a scoring function over the legal list. Passes are the part that makes the turn loop feel complete: a turn with no move is not the end of the game.
- **Tuning:** Board size, weights, AI scoring, pass handling, and winner logic live in `docs/othello-core.js`; canvas art, pointer input, HUD, best score, and the end overlay live in `docs/othello.js`.
