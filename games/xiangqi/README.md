# Xiangqi, but solo

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.2
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/xiangqi-rules.js`](../../docs/xiangqi-rules.js), [`docs/xiangqi-ai.js`](../../docs/xiangqi-ai.js), and [`docs/xiangqi.js`](../../docs/xiangqi.js). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/xiangqi.html`](../../docs/xiangqi.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/xiangqi.html
  ```

- **Controls:** You play red. Click or tap a piece, then a highlighted point. Arrow keys move focus; Enter or Space selects or moves. U undoes your last turn: your move and the engine's reply are removed together. New game resets the board.
- **Rules:** Chinese chess with full legal move filtering, check, checkmate, and stalemate. Red moves first; the side with no legal move loses. The general and advisors stay in the palace, elephants stay on their own side, horses can be blocked at the leg, cannons need exactly one screen to capture, and soldiers gain sideways moves after crossing the river.
- **AI:** Black is driven by a depth-three minimax search with alpha-beta pruning. The evaluation combines material (with advanced-soldier bonuses), mobility, and king safety (advisors, elephants, and palace defenders). There is no opening book and no difficulty menu. The engine runs locally in the page and the board locks while it thinks.
- **Move log:** Coordinate notation such as `Ch3-e3` or `Rh10xh8`; the panel lists moves by pair and the Undo button (or U) restores the position before your last turn. Letters: `K` general, `A` advisor, `E` elephant, `H` horse, `R` chariot, `C` cannon, `P` soldier. Columns run `a`–`i` left to right; rows run 1–10 top to bottom.
- **Not in v0.2:** Clocks, repetition/perpetual-check rules, move export, opening books, difficulty levels, and local two-player mode.
- **Assets and credits:** None. Pieces use Unicode Xiangqi characters and the board is inline SVG.
- **What I learned:** The palace, river, horse leg, elephant eye, and cannon screen are all board constraints. Keeping the rules in a pure module made perft checks possible: the initial position gives 44 / 1,920 / 79,666 nodes at depths 1–3. The first AI version was too slow because check detection generated every enemy move; a directed attack scan brought depth three down to a usable pause. Evaluation also matters: folding material, mobility, and king safety into one board scan was cheaper than three separate passes.
- **Rules note:** A position with the two generals facing on an open file is illegal. The AI searches only legal moves, so it cannot leave its own general in check.
- **Tuning:** Board interaction lives in `docs/xiangqi.js`; move generation and check detection live in `docs/xiangqi-rules.js`; search depth, piece values, and evaluation weights live in `docs/xiangqi-ai.js`.
