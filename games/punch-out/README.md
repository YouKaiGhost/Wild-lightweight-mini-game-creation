# Punch-Out!!, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/punch-out-core.js`](../../docs/punch-out-core.js), [`docs/punch-out.js`](../../docs/punch-out.js), and [`docs/punch-out.html`](../../docs/punch-out.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/punch-out.html`](../../docs/punch-out.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/punch-out.html
  ```

- **Controls:** Watch the arrow during the opponent's tell and dodge that way. A / ← dodges left, D / → dodges right, S / ↓ ducks. When the opponent is stunned, press Space / J or the Punch button. R starts a new match.
- **Rules:** Both boxers start with 100 health. A correct dodge opens a counter window; a punch during that window deals 16 damage. A wrong or missing dodge costs 12 health. The first boxer to reach 0 loses. The panel shows both health bars and the persistent match record.
- **AI:** The opponent cycles through idle, tell, and recover states. The tell picks a left hook, right hook, or uppercut and displays the required dodge as an arrow. The player's job is to read it, not to guess.
- **Scoring:** There is no point score. The persistent record tracks match wins and losses in `localStorage` under `wlmg-punchout-record`, shown as `wins–losses`.
- **Not in v0.1:** Multiple opponents, star punches, knockdown counts, timers, sound, and online play.
- **Assets and credits:** No assets from the original game. The boxer, gloves, ring, ropes, crowd, and tell arrow are drawn on a canvas. This is an original small interpretation of the tell-and-counter boxing loop.
- **What I learned:** A successful dodge should not deal damage by itself. It is more readable as a state change: the opponent becomes stunned, and only a punch inside that window scores. The tell arrow turns waiting into a decision.
- **Tuning:** Health, damage, tell/counter/recover times, attack list, and defense mapping live in `docs/punch-out-core.js`; canvas art, animations, health bars, keyboard/touch controls, record, HUD, and overlays live in `docs/punch-out.js`.
