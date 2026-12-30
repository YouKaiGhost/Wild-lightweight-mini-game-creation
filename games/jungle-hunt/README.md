# Jungle Hunt, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/jungle-hunt-core.js`](../../docs/jungle-hunt-core.js), [`docs/jungle-hunt.js`](../../docs/jungle-hunt.js), and [`docs/jungle-hunt.html`](../../docs/jungle-hunt.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/jungle-hunt.html`](../../docs/jungle-hunt.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/jungle-hunt.html
  ```

- **Controls:** Run left and right with Left/Right or A/D. Press Space to jump. R starts a new game. On touch, hold Left or Right and tap Jump.
- **Rules:** Cross three scenes: jungle, river, and mountain. Jump over boulders, logs, crocodiles, and rocks; collect bananas for bonus points. Reaching a new scene awards a checkpoint bonus. Reach your partner at the end before the 90-second timer expires. Three lives.
- **Scoring:** A banana is worth 50 and each checkpoint 300. Finishing the rescue adds 2,000 plus 300 per remaining life plus 20 per second left. The best final score is stored in `localStorage` under `wlmg-jungle-hunt-best`.
- **Not in v0.1:** The original vine-swinging, swimming, and boulder stages, the native-spear bonus, music, two-player mode, and online scores. All three scenes use the same side-scrolling jump with different hazard art and pacing.
- **Assets and credits:** No external assets. The parallax jungle, river, mountain, ground, hazards, bananas, explorer, rescue partner, particles, and banners are drawn on a canvas. This is an original small interpretation of the multi-scene rescue run.
- **What I learned:** One button, three scenes. The jungle, river, and mountain all use the same jump; changing the hazard art and timing is enough to make the scenes feel different without teaching a new control. The other lesson is that the timer sets the rhythm: a generous timer stops the run from turning into a slow walk, and the clock makes the same jump feel urgent.
- **Tuning:** Run speed, jump height, hazard positions, banana positions, timer, lives, and scoring live in `docs/jungle-hunt-core.js`; canvas art, HUD, touch pad, log, effects, best score, and result card live in `docs/jungle-hunt.js`.
