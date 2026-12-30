# Rainbow Islands, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/rainbow-islands-core.js`](../../docs/rainbow-islands-core.js), [`docs/rainbow-islands.js`](../../docs/rainbow-islands.js), and [`docs/rainbow-islands.html`](../../docs/rainbow-islands.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/rainbow-islands.html`](../../docs/rainbow-islands.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/rainbow-islands.html`.
- **Controls:** Left/Right or A/D moves; Space, Up, or W jumps; X, C, or K conjures a rainbow; Z, V, Down, or S drops a rainbow; R restarts. On touch, hold ◀/▶ and tap Jump, Rainbow, or Drop rainbow.
- **Rules:** Climb five island platforms to collect 3 rainbow drops (400 points each) and reach the top gate with 3 lives. While airborne, conjure a 72-unit rainbow step at your feet (falling onto it lands at once) to jump again; rainbows last 6.5 s with their timer paused while stood on, at most 3 may exist, with a 0.22 s cooldown. On solid ground, conjure an 84-unit forward bridge. Stand on a rainbow and drop it at 430 units/s: it breaks on the first platform below and knocks out each storm imp it passes for 300 points. Touching a patrolling imp costs a life, clears active rainbows, and respawns you with 1.5 s of invulnerability. Opening the gate adds 1,500 plus 300 per remaining life. Best score is stored under `wlmg-rainbow-islands-best`.
- **Not in v0.1:** The original's scrolling multi-island progression, secret rooms, power-ups, boss fights, and sound.
- **Assets and credits:** All art is original canvas drawing (sunset archipelago, sea, island ledges, storm imps, rainbow steps, rainbow drops, gate, climber, particles).
- **What I learned:** A placed platform is a verb when only a few can exist at once, and the same foothold becomes a weapon when it can be dropped onto enemies below.
- **Tuning:** Platforms, physics, rainbow limits, scoring, lives, and events live in `docs/rainbow-islands-core.js`; rendering, HUD, input, log, effects, best score, and result card live in `docs/rainbow-islands.js`.
