# Karate Champ, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/karate-champ-core.js`](../../docs/karate-champ-core.js), [`docs/karate-champ.js`](../../docs/karate-champ.js), and [`docs/karate-champ.html`](../../docs/karate-champ.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/karate-champ.html`](../../docs/karate-champ.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/karate-champ.html`.
- **Controls:** A/D or Left/Right step. J or Space punches, K kicks; hold W/Up for a high strike or S/Down for a low strike (high is the default without a modifier). R starts a new bout. On touch, hold ◀ ▶ and tap HIGH PUNCH, LOW PUNCH, HIGH KICK, or LOW KICK directly.
- **Rules:** Best-of-three point bout (first to 2 points) on a 1D dojo floor from x = 90 to 630. You step at 190 px/s and the rival at 82 px/s, and fighters cannot be closer than 46 px. Your four strikes are high punch (range 74, 0.09 s windup, 0.34 s total), low punch (range 78, 0.11 s, 0.38 s), high kick (range 104, 0.16 s, 0.48 s), and low kick (range 108, 0.18 s, 0.52 s). Each strike resolves once when its windup ends: if the rival is idle and guarding the same height it is blocked; if the rival guards the other height or is busy attacking it scores a point; if the rival is out of range it whiffs. The rival switches guard every 0.75–1.5 s, telegraphs attacks with a 0.10 s slower windup, and its guard is open while attacking. Each clean point is worth 100; winning adds 300. After every point play pauses for 1.1 s and both fighters reset to their marks (270 and 450). Best score is saved under `wlmg-karate-champ-best`.
- **Not in v0.1:** The original's full move list and combos, throws, multiple backdrops, two-player play, bonus stages, and sound.
- **Assets and credits:** All original canvas art (dojo back wall with shoji screens, red sun and kanji disc, hanging lanterns, beams/pillars, wooden perspective floor with fighting ring, procedurally posed blue and red gi fighters with headbands, guard tags, strike arcs, impact particles, rings, popups, and banners) plus CSS step/attack buttons, legend, and card styling.
- **What I learned:** Resolving each strike once at the end of its windup against a single high/low guard check keeps blocks, clean hits, whiffs, and punishing an attacking rival consistent, while the point pause resets spacing and keeps bouts short.
- **Tuning:** Attack windup/active/recovery/range, speeds, separation, guard timing, rival AI, point pause, scoring, and win target live in `docs/karate-champ-core.js`; dojo/fighter rendering, HUD, input (keyboard/touch), effects, best score, and result card live in `docs/karate-champ.js`.
