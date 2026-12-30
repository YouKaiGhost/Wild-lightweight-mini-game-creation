# Gun Fight, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/gun-fight-core.js`](../../docs/gun-fight-core.js), [`docs/gun-fight.js`](../../docs/gun-fight.js), and [`docs/gun-fight.html`](../../docs/gun-fight.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/gun-fight.html`](../../docs/gun-fight.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/gun-fight.html`.
- **Controls:** WASD or arrow keys move. Move the mouse over the corral to aim manually and click to fire, or press/hold Space to fire using auto-aim until you aim with the mouse. R starts a new duel. On touch, hold the on-screen D-pad and tap/hold FIRE (auto-aim), or tap inside the corral to set a manual aim and fire there.
- **Rules:** A 632×496 top-down corral with five circular covers (three cacti of radius 21/22/21 and two crates of radius 28/26) that block movement, bullets, and the rival's line of sight for both gunslingers. First to 5 points wins. You move at 220 px/s; your bullets travel at 560 px/s and your fire cooldown is 0.30 s. Manual aim fires along the pointer/aim vector; until you use the mouse or tap the corral, auto-aim solves for the intercept point using the rival's velocity. The rival moves at 150 px/s plus up to 30 px/s as you score, starts with a 1.0 s grace before its first shot, fires every 1.15 s (reduced by 0.05 s per player point to a 0.75 s minimum), leads by 60% of travel time with ±0.085 rad spread, and never fires through cover. Hitting the rival scores 100; winning the duel adds 500. Each point pauses the round for 1.15 s and resets both gunslingers to their starting corners. If the rival reaches 5 first, the duel ends as a loss and your scored points remain. The best score is saved under `wlmg-gun-fight-best`.
- **Not in v0.1:** The original's maze walls, moving wagon, two-player mode, sudden-death cactus variants, and sound.
- **Assets and credits:** All original canvas art (fenced sandy corral, cacti and crates, teal and red gunslinger hats and revolvers, muzzle flashes, bullets with trails, gold aim reticle, particles, rings, popups, and banners) plus CSS D-pad/FIRE controls, legend, and card styling.
- **What I learned:** Solving a quadratic for the intercept time makes auto-aim lead a moving target, while the same five cover circles block movement, bullets, and line of sight for both sides so positioning matters as much as firing speed.
- **Tuning:** Speeds, cooldowns, AI lead/spread, cover layout, score values, round delay, and win target live in `docs/gun-fight-core.js`; rendering, HUD, input (keyboard/mouse/touch), effects, best score, and result card live in `docs/gun-fight.js`.
