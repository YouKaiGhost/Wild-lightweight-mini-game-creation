# Kung-Fu Master, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/kung-fu-master-core.js`](../../docs/kung-fu-master-core.js), [`docs/kung-fu-master.js`](../../docs/kung-fu-master.js), and [`docs/kung-fu-master.html`](../../docs/kung-fu-master.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/kung-fu-master.html`](../../docs/kung-fu-master.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/kung-fu-master.html
  ```

- **Controls:** Move with Left/Right or A/D. Punch with Z or J, kick with X or K, and jump with Space, Up, or W. On touch, hold the Left/Right buttons to move and tap Punch, Kick, or Jump. R starts a new game.
- **Rules:** Each run climbs five floors with three lives. Floors 1–4 pit the fighter against thugs and knife throwers; floor 5 holds the boss (10 health) and the captive. Thugs walk in and wind up a punch; knifers keep their distance and throw flying knives when at least 140 pixels away, backing off when the fighter closes in and getting cornered at the screen edge. The boss walks in, winds up a heavier punch, and throws knives when far away. Punching is a 0.30-second attack with a short reach that does 1 damage; kicking is a 0.46-second attack with a longer reach that does 2 damage. A punch kills a thug or knifer in two hits; a kick kills either in one. Attacks lock movement until they finish and cannot be started mid-jump. Jumping is purely defensive: it rises about 95 pixels over 0.70 seconds, attacks are disabled in the air, and a jump clears both punches and flying knives. Each defeated enemy and cleared floor scores points; finishing floor 5 adds 2,000 plus 250 per remaining life. A hit costs a life, clears all knives, interrupts wind-ups and attacks, and grants 1.6 seconds of invulnerability.
- **Not in v0.1:** The original arcade's side-scrolling floors, crouch, weapons, stairs, exact sprites, sound, and five-floor layouts. This version uses five single-screen dojo floors with two to three enemies each and a boss on the fifth floor.
- **Assets and credits:** No external assets. The moonlit dojo backgrounds (five color themes), shoji screens, lanterns, wooden floor, the white-gi fighter with red headband, thugs, knifers, boss, flying knives, particles, popups, and banners are drawn on a canvas. This is an original small interpretation of climbing five floors of thugs to rescue a captive.
- **What I learned:** Kick is slower but does two damage: a thug falls to two punches or one kick, and the kick's longer wind-up and recovery are a real commitment. Jumping is how you dodge, not how you attack: there is no aerial attack, so reading the wind-up and timing the hop is the defensive skill rather than mashing a third attack.
- **Tuning:** Canvas dimensions, ground line, player speeds, attack ranges/damage/timings, jump speed and gravity, enemy stats, floor lists, spawn interval, scoring, and lives live in `docs/kung-fu-master-core.js`; canvas art, character and knife drawing, HUD, controls, log, effects, best score, and result card live in `docs/kung-fu-master.js`.
