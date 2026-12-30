# Oregon Trail, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/oregon-trail-core.js`](../../docs/oregon-trail-core.js), [`docs/oregon-trail.js`](../../docs/oregon-trail.js), and [`docs/oregon-trail.html`](../../docs/oregon-trail.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/oregon-trail.html`](../../docs/oregon-trail.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/oregon-trail.html
  ```

- **Controls:** Choose a pace and rations, then Travel, Rest, or Hunt. When an event appears, pick one response. Keyboard: T travel, E rest, H hunt, 1–3 choose an event option, R new journey.
- **Rules:** Cross 2,000 miles in 130 days. Each travel day consumes food, adds distance, and changes health based on pace and rations. Slow is safer, fast is quicker but costs health. Rest recovers health. Hunt adds food at the cost of a day and a little health. Events offer a choice with a cost. The run ends if health or days run out; reaching Oregon City wins.
- **Scoring:** Distance, remaining health, and leftover food add to the final score. A completed journey also adds a large finish bonus and a time bonus. The best final score is stored in `localStorage` under `wlmg-oregon-trail-best`.
- **Not in v0.1:** A general store, wagon inventory, river mini-games, party member names, diseases, Native American encounters handled with historical care, sound, and online scores.
- **Assets and credits:** No external assets. The prairie, mountains, forts, Chimney Rock, river, wagon, oxen, Oregon City, and landmark strip are drawn on a canvas. This is an original small interpretation of the resource-journey loop.
- **What I learned:** A day is a bundle of tradeoffs, and a random event feels much better when it is written as a small scene with a choice and a line in the chronicle.
- **Tuning:** Distance, days, party size, food, health, pace, rations, event odds, event effects, and scoring live in `docs/oregon-trail-core.js`; canvas art, HUD, controls, event card, log, best score, and overlays live in `docs/oregon-trail.js`.
