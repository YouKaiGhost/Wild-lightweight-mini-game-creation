# Adventure, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/adventure-core.js`](../../docs/adventure-core.js), [`docs/adventure.js`](../../docs/adventure.js), and [`docs/adventure.html`](../../docs/adventure.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/adventure.html`](../../docs/adventure.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/adventure.html`.
- **Controls:** Arrow keys or WASD move; R restarts. On touch, hold the four on-screen direction buttons.
- **Rules:** Explore a 15×11 tile maze (40 px tiles) with steps every 0.115 s. Pick up the blue key in the lower-left chamber to open the blue gate (D), and the red key in the right rooms to open the red gate (G) into the chalice alcove. Keys are consumed at their gates. The sword (50 points) lets you slay dragons by moving onto them (200 each); without it, a dragon hit costs a life and respawns you at the start with 1.4 s invulnerability. You have 3 lives. Blue and red keys are 50 each, the optional golden idol 150, and the chalice 500. Return to a golden H tile with the chalice to win for +1,000 and +300 per remaining life. Three dragons chase by breadth-first search on staggered 0.48/0.52/0.45 s timers. The best score is stored under `wlmg-adventure-best`.
- **Not in v0.1:** The original's bat, magnet/bridge items, ducks, castles, multiple difficulty variants, and sound.
- **Assets and credits:** All original canvas art (stone wall/floor tiles, gate bars, keys, sword, idol, chalice, glowing home tiles, three winged dragons, knight avatar, particles, rings, popups, and banners).
- **What I learned:** Consumed keys turn locked gates into a readable chain of goals, while a sword pickup flips chasing dragons from hazards into tempting point targets.
- **Tuning:** Map, movement, dragon BFS/timers, scoring, gates, collisions, and logs live in `docs/adventure-core.js`; rendering, HUD, input, effects, best score, and result card live in `docs/adventure.js`.
