# Crazy Climber, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/crazy-climber-core.js`](../../docs/crazy-climber-core.js), [`docs/crazy-climber.js`](../../docs/crazy-climber.js), and [`docs/crazy-climber.html`](../../docs/crazy-climber.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/crazy-climber.html`](../../docs/crazy-climber.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/crazy-climber.html`.
- **Controls:** Left/Right arrows or A/D move between four window columns; Q/Z/J grab with the left hand; E/X/L grab with the right hand; R restarts. On touch, use the Move and Left hand / Right hand buttons.
- **Rules:** Climb 16 floors, half a floor per correct grab. The Next hand label alternates left/right; pressing the wrong hand does nothing. Each correct grab scores 25 points, raises the climber, and has a 0.14 s cooldown; lane moves have a 0.11 s cooldown. Flower pots and birds spawn from 1.05 s down toward 0.62 s as you climb, falling down a random column at 1.55–2.55 floors/s. A hazard reaching your height within 0.38 floors in your column costs one life, drops you 0.5 floors, and gives 1.3 s invulnerability; you have three lives. Grabbing at floor 16 wins and adds 1,000 points plus 300 per remaining life (maximum clean score 2,700). Losing all lives ends the climb with earned points, and the best score is stored under `wlmg-crazy-climber-best`.
- **Not in v0.1:** The original's dual-joystick limb controls, window-opening/falling climber animations, multiple buildings, and sound.
- **Assets and credits:** All original canvas art (dusk sky and skyline, scrolling building facade with lit/unlit windows and ledges, roof slab/water tower/red light, climber with alternating reaching arms, flower pots and flapping birds, particles, popups, and banners).
- **What I learned:** Splitting the climb into an alternating hand rhythm and separate lane dodges keeps two-hand controls legible, while storing hazards in floor units keeps falling objects aligned with the scrolling facade.
- **Tuning:** Tower geometry, scroll, move/grab cooldowns, hazard spawning/fall/collision, lives, scoring, and logs live in `docs/crazy-climber-core.js`; facade/climber/hazard rendering, HUD, input, effects, best score, and result card live in `docs/crazy-climber.js`.
