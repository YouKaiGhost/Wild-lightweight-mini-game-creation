# Chess, but solo

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.2
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/chess-rules.js`](../../docs/chess-rules.js), [`docs/chess-ai.js`](../../docs/chess-ai.js), and [`docs/chess.js`](../../docs/chess.js). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/chess.html`](../../docs/chess.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/chess.html
  ```

- **Controls:** You play white. Click or tap a piece, then a highlighted square. Arrow keys move focus; Enter or Space selects or moves. U undoes your last turn: your move and the engine's reply are removed together. New game resets the board.
- **Rules:** Chess with castling, en passant, promotion (queen/rook/bishop/knight), check, checkmate, and stalemate. White moves first.
- **Board layout:** The board always uses eight explicit rows and columns, so all 64 cells stay square even when a rank is empty. See the [feedback log](../../FEEDBACK.md) for the 2026-11-30 fix.
- **AI:** Black is driven by a depth-three minimax search with alpha-beta pruning. The evaluation combines material, mobility, pawn advancement, piece centralization, and king safety (castling rights, pawn shield, and king position). Castling, en passant, and all four promotion choices come from the same rules module, so they are part of the search. There is no opening book and no difficulty menu. The board locks while the engine thinks.
- **Move log:** Coordinate notation such as `Ng1-f3`, `O-O`, or `e7-e8=Q+`; the panel lists moves by pair and Undo (or U) restores the position before your last turn.
- **Not in v0.2:** Clocks, threefold repetition, the fifty-move rule, insufficient-material draws, opening books, difficulty levels, and local two-player mode.
- **Assets and credits:** None. Pieces use Unicode chess glyphs and the board uses CSS.
- **What I learned:** Castling is three separate checks: the king cannot start in check, cross an attacked square, or land in check. En passant is a one-ply ghost square with a captured pawn beside the destination. Keeping both in the position object made the perft checks possible: the initial position gives 20 / 400 / 8,902 / 197,281 nodes at depths 1–4. The search reuses the same move generator, so the AI can castle, capture en passant, and promote without special cases. A depth-three search is roughly a quarter of a second on the opening position, which is short enough to feel like a pause rather than a freeze.
- **Tuning:** Board interaction lives in `docs/chess.js`; move generation, castling rights, en passant, promotion, and legal filtering live in `docs/chess-rules.js`; search depth, piece values, and evaluation terms live in `docs/chess-ai.js`.
