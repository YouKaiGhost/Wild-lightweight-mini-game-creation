# Hammurabi, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/hammurabi-core.js`](../../docs/hammurabi-core.js), [`docs/hammurabi.js`](../../docs/hammurabi.js), and [`docs/hammurabi.html`](../../docs/hammurabi.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/hammurabi.html`](../../docs/hammurabi.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/hammurabi.html
  ```

- **Controls:** Edit how many acres to buy or sell, how many bushels to feed the people, and how many bushels to plant, then press Next year. R starts a new reign. On touch, use the number inputs and the on-screen button.
- **Rules:** Rule for 10 years. You begin with 100 people, 1,000 acres, and 2,800 bushels. Each person eats 20 bushels a year. One planted bushel covers one acre. Land can be bought or sold at the current price. The harvest yields 1–6 bushels per planted acre, and rats can eat up to 25% of it. A fed population grows by 5%; starvation can end the reign. Score is population + acres / 10 + bushels / 100. Selling land is allowed, and is often the way to buy food after a bad harvest.
- **Scoring:** The final score is stored as the best result in `localStorage` under `wlmg-hammurabi-best`.
- **Not in v0.1:** Multiple kingdoms, random events beyond harvest and rats, trade goods, difficulty settings, sound, and online scores.
- **Assets and credits:** No external assets. The sky, fields, houses, ziggurat, granary, and river are drawn on a canvas. This is an original small interpretation of the ancient resource-management game.
- **What I learned:** Land, food, and seed all come out of one bushel budget, so every number changes the next year's options. Randomness works better as a written report after the decision than as hidden state during it.
- **Tuning:** Years, starting resources, food per person, growth rate, harvest range, rat share, and score weights live in `docs/hammurabi-core.js`; canvas art, ledger form, validation messages, best score, and overlays live in `docs/hammurabi.js`.
