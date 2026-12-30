# Klondike solitaire, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/klondike-core.js`](../../docs/klondike-core.js), [`docs/klondike.js`](../../docs/klondike.js), and [`docs/klondike.html`](../../docs/klondike.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/klondike.html`](../../docs/klondike.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/klondike.html
  ```

- **Controls:** Click the stock to draw one card. Click a face-up card to select it and every legal card below it, then click a foundation or tableau column. Double-click a top card to send it to its foundation. R starts a new game. On touch, tap the stock, a card, and a destination. On narrow screens the board scrolls sideways inside its frame.
- **Rules:** Standard draw-one Klondike. The seven tableau columns start with 1–7 cards, only the last card face up. Build tableau columns down in alternating colors and move any face-up descending alternating sequence. Empty columns accept kings only. Foundations build each suit from ace to king. When the stock is empty, click it again to recycle the waste.
- **Scoring:** 10 points per foundation card, plus 500 for a win. Moves are counted separately. The best score is stored in `localStorage` under `wlmg-klondike-best`.
- **Not in v0.1:** Draw-three mode, undo, hints, autocomplete, drag-and-drop, timed scoring, and saved games.
- **Assets and credits:** No assets from any commercial Klondike. The cards, suits, backs, and table are plain HTML and CSS, using Unicode suit symbols.
- **What I learned:** The UI can stay thin when every drop asks the core the same two questions: is this a legal sequence, and does the destination accept its first card? Recycling the waste is not a new rule—it is just dealing the waste back into the stock.
- **Tuning:** Deck, deal, stock/waste, sequences, foundations, moves, and scoring live in `docs/klondike-core.js`; DOM cards, selection, click/double-click moves, horizontal scrolling, HUD, and overlays live in `docs/klondike.js`.
