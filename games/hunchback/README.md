# Hunchback, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/hunchback-core.js`](../../docs/hunchback-core.js), [`docs/hunchback.js`](../../docs/hunchback.js), and [`docs/hunchback.html`](../../docs/hunchback.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/hunchback.html`](../../docs/hunchback.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/hunchback.html`.
- **Controls:** The bellringer runs automatically. Space, Up, or W jumps; R restarts. On touch, tap Jump.
- **Rules:** Ring the bells on three rampart stages (Outer Wall, Gatehouse, Great Bell) with 3 lives. The stages carry 4, 6, and 6 obstacles made of gaps and fireballs; each obstacle cleared awards 100 points. Run speeds are 170, 190, and 215. Jump velocity is 520 under 1,400 gravity, clearing about 92 units over a 0.73-second leap, and a jump pressed up to 0.13 seconds before landing is buffered. Gaps are 60–76 wide; fireballs roll toward you at 45, 55, or 60. Touching a gap or fireball costs a life and restarts the current stage with 1.5 seconds of invulnerability while keeping earned score. Ringing a bell awards 500 points and starts the next stage with 0.8 seconds of invulnerability; stage 3 adds a win bonus of 1,000 plus 300 per remaining life. Best score is stored under `wlmg-hunchback-best`.
- **Not in v0.1:** The original's full set of scrolling castle screens, inter-stage sequence variations, and sound.
- **Assets and credits:** All original canvas art (dawn, sunset, and night castle backdrops, parallax towers, stone ramparts, broken gaps with embers, rolling fireballs, bell tower with hanging cage and golden bell, hunchbacked bellringer, particles).
- **What I learned:** With only one jump button, a fixed gap and an oncoming fireball have to read differently at a glance, and keeping earned score through a stage restart turns a late mistake into a short memory test instead of a full replay.
- **Tuning:** Stage layouts, physics, obstacles, scoring, lives, and events live in `docs/hunchback-core.js`; rendering, HUD, input, log, effects, best score, and result card live in `docs/hunchback.js`.
