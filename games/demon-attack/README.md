# Demon Attack, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/demon-attack-core.js`](../../docs/demon-attack-core.js), [`docs/demon-attack.js`](../../docs/demon-attack.js), and [`docs/demon-attack.html`](../../docs/demon-attack.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/demon-attack.html`](../../docs/demon-attack.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/demon-attack.html`.
- **Controls:** Left/Right arrows or A/D slide the cannon; hold Space, X, or K to fire; R restarts. On touch, hold Move Left/Move Right and hold Fire (or tap Fire to pulse).
- **Rules:** Clear three waves with 3 lives and at most 2 player shots in flight (0.15 s cooldown): Frozen Scouts (5 large demons in one swaying row, no splits), Split Flight (5 large demons; each splits into two small divers when shot), and Diving Brood (6 large demons in two rows, all splitting). Large demons are worth 100 points and small divers 50. Formation demons sway side to side, periodically dive at the cannon, and each fires one aimed orange shot as its dive begins. A diving demon that reaches the bottom returns to formation; a diving demon or aimed shot that hits the cannon costs a life. Small divers that slip off the bottom disappear without costing a life. A lost life respawns the cannon in the center with 1.5 s of invulnerability and clears all bullets while returning divers to formation. Clearing a wave awards 500 points; clearing all three adds 1,000 plus 300 per remaining life. Best final score is stored under `wlmg-demon-best`.
- **Not in v0.1:** The original's more elaborate formation patterns and flying saucer bonus, rotating command/Death Ship escalation, and sound.
- **Assets and credits:** All original canvas art (aurora and starfield, ice mountains and cracked glowing ground, blue/gold laser cannon with shield bubble, flapping red/orange large demons with horns and fangs, purple/cyan small divers, cyan player bolts, orange aimed shots, particles/rings/popups, and wave progress header).
- **What I learned:** Splitting a target into two small divers changes a wave from aiming into cleanup, and firing one aimed shot at the start of every dive makes the danger readable and dodgeable instead of random.
- **Tuning:** Waves, formation movement, dive timing, bullets, splits, scoring, lives, and events live in `docs/demon-attack-core.js`; rendering, HUD, input, log, effects, best score, and result card live in `docs/demon-attack.js`.
