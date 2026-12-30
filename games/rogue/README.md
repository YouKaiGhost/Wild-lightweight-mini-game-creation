# Rogue, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/rogue-core.js`](../../docs/rogue-core.js), [`docs/rogue.js`](../../docs/rogue.js), and [`docs/rogue.html`](../../docs/rogue.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/rogue.html`](../../docs/rogue.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/rogue.html
  ```

- **Controls:** Arrows or WASD move and bump-attack. Space, `.`, or the center D-pad button waits. `1` drinks a potion. `2` reads a scroll. `>` or Enter takes the stairs. `R` starts a new game. On touch, use the D-pad, Wait, Descend, and the Use buttons in the pack.
- **Rules:** Cross three procedurally generated 9×9 floors. Walk into an enemy to attack it; enemies move or attack after every player turn. Potions heal 8 HP. Scrolls deal 4 damage to every enemy on the floor. Stairs take you one floor deeper. The Ember Sigil is on depth 3. Take it to win. If HP reaches 0, the run ends.
- **Scoring:** Gold, kills, depth, and remaining HP add to the final score. A win also adds a large sigil bonus. The best final score is stored in `localStorage` under `wlmg-rogue-best`.
- **Not in v0.1:** A full inventory, equipment, character classes, hunger, permadeath history, ranged attacks, a boss beyond the warden, sound, and online scores.
- **Assets and credits:** No external assets. The dungeon tiles, fog, player, enemies, items, stairs, relic, and map effects are drawn on a canvas. This is an original small interpretation of the procedural dungeon-crawl loop.
- **What I learned:** A turn is a promise: every choice gives the dungeon an answer. Procedural rooms also need a reason to exist, so stairs, enemies, and supplies have to be placed with the player's route in mind.
- **Tuning:** Board size, depth count, enemy stats, item counts, visibility radius, combat, potion/scroll values, and scoring live in `docs/rogue-core.js`; canvas art, HUD, D-pad, pack, log, best score, and result card live in `docs/rogue.js`.
