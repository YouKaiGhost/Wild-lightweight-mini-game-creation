# Nim, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/nim-core.js`](../../docs/nim-core.js), [`docs/nim.js`](../../docs/nim.js), and [`docs/nim.html`](../../docs/nim.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/nim.html`](../../docs/nim.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/nim.html
  ```

- **Controls:** Click a pile, then choose how many objects to take from it. The mode buttons start a new game in normal or misère play. R starts a new game. On touch, tap a pile and then a number.
- **Rules:** Three piles start at 3, 5, and 7. On your turn, take any positive number of objects from exactly one pile. In normal play, taking the last object wins. In misère play, taking the last object loses.
- **AI:** The AI uses a memoized win/lose search over the small pile state. It always chooses a move that leaves the opponent in a losing state when one exists; otherwise it takes a legal move and waits for a mistake.
- **Scoring:** You score 100 points for a win plus the number of objects you took. A loss scores only the objects you took. The best score is stored in `localStorage` under `wlmg-nim-best`.
- **Not in v0.1:** Custom pile counts, more piles, online play, and a move history.
- **Assets and credits:** No assets from the original game. Nim is an ancient mathematical game with many variants; the piles, tokens, and table here are drawn on a canvas and DOM controls.
- **What I learned:** A tiny game can use a full search instead of a clever formula. Normal and misère play share every rule except the base case, so the mode switch is one line in the evaluation.
- **Tuning:** Initial piles, modes, legal moves, win/lose search, and scoring live in `docs/nim-core.js`; canvas tokens, pile selection, take buttons, mode controls, best score, HUD, and overlays live in `docs/nim.js`.
