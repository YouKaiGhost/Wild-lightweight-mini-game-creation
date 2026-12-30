# Wizard of Wor, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/wizard-of-wor-core.js`](../../docs/wizard-of-wor-core.js), [`docs/wizard-of-wor.js`](../../docs/wizard-of-wor.js), and [`docs/wizard-of-wor.html`](../../docs/wizard-of-wor.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/wizard-of-wor.html`](../../docs/wizard-of-wor.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/wizard-of-wor.html
  ```

- **Controls:** Move with Arrows or WASD. Your last direction is your aim. Hold Space to fire. R starts a new game. On touch, hold a direction to move or aim, and hold Fire.
- **Rules:** Clear three arena waves. Monsters chase you and are worth points. After three kills, a hidden Worluk may appear; it flees and shows only on the radar, but is worth a large bonus. In the final wave, clearing the room summons the hidden Wizard, who must be destroyed to win. A monster or the Wizard costs a life; the radar keeps tracking hidden threats. Three lives.
- **Scoring:** A monster is worth 100, a Worluk 300, and the Wizard 1,000. Clearing a wave adds 250 times the wave number. Finishing the dungeon adds 1,500 plus 300 per remaining life. The best final score is stored in `localStorage` under `wlmg-wizard-of-wor-best`.
- **Not in v0.1:** Two-player co-op, the original monster roster, the full Wizard behavior, synthesized speech, dungeon music, a level editor, and online scores. Each wave reuses the same arena with a larger quota and faster monsters.
- **Assets and credits:** No external assets. The stone maze, radar strip, hero, monsters, hidden shimmer, beams, particles, and banners are drawn on a canvas. This is an original small interpretation of the radar-and-arena hunt.
- **What I learned:** The radar is the room. The maze shows what you can shoot; the radar shows what is hunting you, and splitting attention between the two is the real skill. The other lesson is that a wave is a countdown: every kill makes the next spawn closer and the Worluk more tempting, so clearing the room becomes a race against your own greed.
- **Tuning:** Maze layout, wave quotas, movement and fire timers, monster speed, lives, and scoring live in `docs/wizard-of-wor-core.js`; canvas art, radar, HUD, touch pad, log, effects, best score, and result card live in `docs/wizard-of-wor.js`.
