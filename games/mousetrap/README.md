# Mousetrap, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/mousetrap-core.js`](../../docs/mousetrap-core.js), [`docs/mousetrap.js`](../../docs/mousetrap.js), and [`docs/mousetrap.html`](../../docs/mousetrap.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/mousetrap.html`](../../docs/mousetrap.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/mousetrap.html
  ```

- **Controls:** Move with Arrows or WASD. Press Space to close the gate posts; press it again to reopen them early. R starts a new game. On touch, hold a direction to move and tap Gates.
- **Rules:** Collect every cheese wedge in the pantry. Closing the gates blocks the cats for 3.2 seconds, and any cat standing on a gate post when it closes is trapped for bonus points and respawns after four seconds. You have three gate charges; one recharges every five seconds. The mouse can slip through closed gates, so they are a tactical barrier rather than a cage. Clear three pantries with more cats each time. Three lives.
- **Scoring:** A cheese wedge is worth 50 and a trapped cat 150. Clearing a pantry adds 300 times the pantry number. Finishing all three adds 1,200 plus 200 per remaining life. The best final score is stored in `localStorage` under `wlmg-mousetrap-best`.
- **Not in v0.1:** The original dog helper, bonus items, multiple maze layouts, synthesized speech, music, two-player mode, and online scores. All three pantries reuse the same gate layout with more and faster cats.
- **Assets and credits:** No external assets. The pantry floor, stone walls, gate posts, cheese, mouse, cats, particles, and banners are drawn on a canvas. This is an original small interpretation of the gate-and-cheese chase.
- **What I learned:** A gate is a resource. Closing every post at once is powerful, so the charge meter turns a simple button into a decision: spend the safe window now, or save it for the last wedge. The other lesson is that free movement for one side matters: the mouse slips through closed bars while the cats cannot, which makes the gates a tool instead of a chore and keeps the player from locking themselves out of the pantry.
- **Tuning:** Maze layout, cheese sets, cat counts and speed, gate duration and recharge, lives, and scoring live in `docs/mousetrap-core.js`; canvas art, HUD, touch pad, log, effects, best score, and result card live in `docs/mousetrap.js`.
