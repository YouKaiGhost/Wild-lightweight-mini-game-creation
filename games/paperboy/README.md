# Paperboy, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/paperboy-core.js`](../../docs/paperboy-core.js), [`docs/paperboy.js`](../../docs/paperboy.js), and [`docs/paperboy.html`](../../docs/paperboy.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/paperboy.html`](../../docs/paperboy.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/paperboy.html
  ```

- **Controls:** Ride with Left/Right or A/D. Press Q to throw left and E to throw right. R starts a new route. On touch, hold the ride buttons and tap Throw left or Throw right.
- **Rules:** Ride three days of a scrolling street. Throw a paper when a subscriber's blue mailbox is close. Delivering adds points; hitting a non-subscriber's window costs points. Cars and dogs take one of three lives. Finish all three days to win. Misses are free, but a missed subscriber is a missed opportunity.
- **Scoring:** A delivery is worth 100 points, a broken window costs 50, and each completed day adds a bonus. Finishing the route adds a life bonus. The best final score is stored in `localStorage` under `wlmg-paperboy-best`.
- **Not in v0.1:** A full week, newspaper headlines, training mode, extra hazards, a route editor, sound, and online scores.
- **Assets and credits:** No external assets. The street, houses, mailboxes, bicycle, cars, dogs, papers, particles, and banners are drawn on a canvas. This is an original small interpretation of the scrolling delivery route.
- **What I learned:** A throw is a timing window, not a click. The route also becomes a schedule: subscribers, cars, and dogs arrange the street into a rhythm, and every delivery competes with getting out of the way.
- **Tuning:** Route length, day count, scroll speed, throw range, house spacing, subscriber odds, hazard counts, movement, and scoring live in `docs/paperboy-core.js`; canvas art, HUD, ride/throw controls, log, effects, best score, and result card live in `docs/paperboy.js`.
