# Venture, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/venture-core.js`](../../docs/venture-core.js), [`docs/venture.js`](../../docs/venture.js), and [`docs/venture.html`](../../docs/venture.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/venture.html`](../../docs/venture.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/venture.html
  ```

- **Controls:** Move with Arrows or WASD. Hold Space to shoot. R starts a new game. On touch, hold a direction to move and hold Fire to shoot.
- **Rules:** Four treasure rooms surround a central hub. Enter a room and take its chest; if ghouls remain, the door seals until every ghoul in that room is killed. Collect all four treasures to open the stairs in the hub, then reach them. Three floors with more and faster ghouls. Three lives.
- **Scoring:** A chest is worth 250 and a ghoul 150. Clearing a floor adds 400 times the floor number. Finishing all three adds 2,000 plus 300 per remaining life. The best final score is stored in `localStorage` under `wlmg-venture-best`.
- **Not in v0.1:** The original room-by-room map, shops, keys, different monster types, music, two-player mode, and online scores. All three floors reuse the same cross-shaped dungeon with more ghouls.
- **Assets and credits:** No external assets. The dungeon floor, stone walls, torches, doors, chests, stairs, adventurer, ghouls, arrows, particles, and banners are drawn on a canvas. This is an original small interpretation of the enter-the-room treasure raid.
- **What I learned:** A door is a commitment. Taking the chest seals the room, so the loot is not a free pickup; it is a decision to finish the fight before leaving, and that turns every room into a small arena. The other lesson is that the hub is the scoreboard: the stairs only open when all four rooms are empty, so the last walk back through the hub is the reward for finishing the checklist.
- **Tuning:** Dungeon layout, rooms, chests, ghoul counts and speed, door rules, lives, and scoring live in `docs/venture-core.js`; canvas art, HUD, touch pad, log, effects, best score, and result card live in `docs/venture.js`.
