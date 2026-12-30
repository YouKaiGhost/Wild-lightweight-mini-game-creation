# Lemonade Stand, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/lemonade-core.js`](../../docs/lemonade-core.js), [`docs/lemonade.js`](../../docs/lemonade.js), and [`docs/lemonade.html`](../../docs/lemonade.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/lemonade.html`](../../docs/lemonade.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/lemonade.html
  ```

- **Controls:** Drag the price and cups sliders, then press Sell this day. Weather is shown before the sale; unsold cups are lost. R starts a new season when focus is not inside a slider.
- **Rules:** You have ten days and $20.00. Each cup costs $0.12 to make. Set a price and choose how many cups to make; demand is weather × price × a little noise. Sold cups earn the price, unsold cups are wasted, and the day advances. The final cash is your score.
- **Weather:** Hot and sunny days raise demand; cloudy is mild; rainy is slow. The panel shows the weather and a qualitative demand hint before you commit.
- **Scoring:** The best final cash is stored in `localStorage` under `wlmg-lemonade-best`.
- **Not in v0.1:** Ingredients, ice, staff, multiple stands, ads, random events, difficulty settings, and online leaderboards.
- **Assets and credits:** None. The stand, weather, pitcher, cups, and scene are CSS shapes.
- **What I learned:** A management game can be one transaction per day. The interesting part is not a simulation loop; it is presenting the weather, the price, the stock, and the result clearly enough that the next decision feels informed.
- **Tuning:** Days, starting cash, cup cost, weather weights, price sensitivity, demand noise, and the daily transaction live in `docs/lemonade-core.js`; sliders, scene, weather labels, daily report, best cash, and the season overlay live in `docs/lemonade.js`.
