# Boulder Dash, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/boulder-core.js`](../../docs/boulder-core.js), [`docs/boulder.js`](../../docs/boulder.js), and [`docs/boulder.html`](../../docs/boulder.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/boulder.html`](../../docs/boulder.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/boulder.html
  ```

- **Controls:** Arrow keys or WASD move the miner; hold a direction to keep moving. R starts a new game. On touch, hold a direction button.
- **Rules:** Clear three caves. Collect every diamond in a cave to unlock its exit, then step on the exit. Dirt can be dug by walking into it; steel walls and rocks block movement. Rocks and diamonds fall when the cell below is empty, and can roll off solid ground into an empty side cell. A falling rock or diamond crushes the miner.
- **Lives and time:** Each cave has a time limit. Being crushed or running out of time costs a life and restarts the current cave; your score rolls back to the score at the start of that cave, so a death cannot be farmed. Three lives total.
- **Scoring:** Each diamond is 10. Clearing a cave adds 100 plus 5 for each whole second left on the clock. The best score is stored in `localStorage` under `wlmg-boulder-best`.
- **Not in v0.1:** Pushing rocks, enemies, the amoeba, magic walls, a level editor, sound, and online leaderboards.
- **Assets and credits:** No assets from the original game. Inspired by Boulder Dash (Peter Liepa and Chris Gray); the cave, dirt, diamonds, rocks, miner, and exit here are drawn on a canvas.
- **What I learned:** Falling terrain is easier to reason about as its own timer-driven system than as part of player movement. The exit as a quota check also removes a whole separate win condition: collection and progression share the same number.
- **Tuning:** Cave maps, time limits, move delay, rock delay, rolling, lives, scoring, and the exit rule live in `docs/boulder-core.js`; canvas art, held-key/touch input, best score, HUD, death notices, and overlays live in `docs/boulder.js`.
