# The Fairyland Story, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/fairyland-core.js`](../../docs/fairyland-core.js), [`docs/fairyland.js`](../../docs/fairyland.js), and [`docs/fairyland.html`](../../docs/fairyland.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/fairyland.html`](../../docs/fairyland.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/fairyland.html`.
- **Controls:** Left/Right or A/D moves; Space, Up, or W jumps; X, C, or K casts a spell; R restarts. On touch, hold ◀/▶, tap Jump, and tap Spell.
- **Rules:** Clear three single-screen castle rounds (Candy Hall, Frosting Gallery, Royal Bakery) with 3 lives. Platforms are one-way, 110 units apart: jump up through them and land from above. Move speed is 185, jump velocity 600 under 1,400 gravity (about 124 units over 0.86 s). Spells fly at 470 for 0.42 s (about 197 units) with a 0.32 s cooldown. A spell turns an active monster into a cake (2 extra spell hits to break for 100 points; reverts after 6 s). Push a resting cake at 90 units/s; once its center passes a platform edge it falls at 100 units/s horizontally and can land below. A caked monster that exits the screen is worth 300 points; monsters hit by a pushed or falling cake are squashed for 300, 600, then 1,200 points in the same drop. Monsters bounce off resting cakes. Touching an active monster or a falling cake costs a life, and falling into a pit costs a life; respawn returns to the round start with 1.5 s of invulnerability, dead monsters gone and the rest reset. Round 1 has 2 goblins, round 2 has 2 imps and a wizard, and round 3 has 2 imps and 2 goblins. Each round awards 500 points; clearing all three adds 1,000 plus 300 per remaining life. Best score is stored under `wlmg-fairyland-best`.
- **Not in v0.1:** The original's 101 rounds, shrinking wizards, multiplying clerics, power-ups, boss, and sound.
- **Assets and credits:** All original canvas art (pastel castle halls, arched night windows, bunting, side pillars, frosted cake platforms, goblins, imps, wizard, cake with cherry and crack states, spell bolt, witch Ptolemy, particles).
- **What I learned:** Offering two finishers for a transformed enemy — a safe 100-point spell break or a risky 300-point shove with squash combos — makes every transformation a small decision, and one-way floors turn those falling cakes into cross-tier traps.
- **Tuning:** Round layouts, movement, spell and cake rules, scoring, lives, and events live in `docs/fairyland-core.js`; rendering, HUD, input, log, effects, best score, and result card live in `docs/fairyland.js`.
