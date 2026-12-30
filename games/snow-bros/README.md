# Snow Bros., but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/snow-bros-core.js`](../../docs/snow-bros-core.js), [`docs/snow-bros.js`](../../docs/snow-bros.js), and [`docs/snow-bros.html`](../../docs/snow-bros.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/snow-bros.html`](../../docs/snow-bros.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/snow-bros.html`.
- **Controls:** Left/Right or A/D move; Space, Up, or W jumps; Z, J, X, or K fires a snow puff; hold a direction while firing to aim that way; R restarts. On touch, hold ◀/▶, tap Jump, and hold Snow.
- **Rules:** Clear three slopes holding 4, 5, and 6 patrolling goblins with 3 lives. Four snow puffs (450 units/s, 0.85 s life, 0.16 s cooldown, at most 4 on screen, passing through packed snowballs) pack a goblin into a snowball and score 100 points. Walk into a packed snowball to roll it at 360 units/s for up to 3.6 s and 2 wall bounces; each goblin it touches in that roll scores 200, 400, 600, and so on, then the snowball melts. Clearing stages awards 800, 1,200, and 1,600 points; finishing all three adds 2,000 plus 400 per remaining life. Touching a patrolling goblin costs a life and respawns you at the left edge with 1.6 seconds of invulnerability (1 second at a new stage). Best score is stored under `wlmg-snow-bros-best`.
- **Not in v0.1:** The original's two-player mode, bonus items, themed stage gimmicks, boss fights, and sound.
- **Assets and credits:** All art is original canvas drawing (snowy mountains, frozen lake, snow platforms, twin snowman, snow goblins, snow puffs, rolling snowballs, effects).
- **What I learned:** A packed snowball delays the reward until the player pushes it, and chain scoring rewards herding enemies into one roll rather than taking the first safe shot.
- **Tuning:** Stage layouts, physics, snow limits, scoring, lives, and events live in `docs/snow-bros-core.js`; rendering, HUD, input, log, effects, best score, and result card live in `docs/snow-bros.js`.
