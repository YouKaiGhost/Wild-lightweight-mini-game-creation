# Zoo Keeper, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/zoo-keeper-core.js`](../../docs/zoo-keeper-core.js), [`docs/zoo-keeper.js`](../../docs/zoo-keeper.js), and [`docs/zoo-keeper.html`](../../docs/zoo-keeper.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/zoo-keeper.html`](../../docs/zoo-keeper.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/zoo-keeper.html
  ```

- **Controls:** Move with Arrows or WASD. Touch an animal to rescue it; rescued animals follow behind you. Step on the gate to deliver the train. R starts a new game. On touch, hold the direction pad.
- **Rules:** Rescue six animals per stage and bring them to the gate at the bottom. The rival zookeeper and lions chase you; contact costs a life, scatters the train, and sends rescued animals back to their home spots. Each follower slows you down. Three stages, three lives.
- **Scoring:** An animal is worth 50 when rescued and another 200 when delivered. Clearing a stage adds 400 times the stage number. Finishing all three adds 1,800 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-zoo-keeper-best`.
- **Not in v0.1:** The original zoo layout, animal-catching mini-games, different predators, music, two-player mode, and online scores. All three stages reuse the same enclosure with more lions and a faster rival.
- **Assets and credits:** No external assets. The grass, hedges, gate, six animals, rescue train, rival zookeeper, lions, particles, and banners are drawn on a canvas. This is an original small interpretation of the animal-rescue chase.
- **What I learned:** The rescue train is the risk. Every saved animal is score, but it also lengthens the train and slows the player, so the reward and the danger are the same object and every pickup is a decision. The other lesson is that home is a route, not a place: the gate is always visible, but the route changes with the train and the chasers, so the level is finished when the last animal is delivered, not when it is found.
- **Tuning:** Enclosure layout, animal homes, rival and lion counts and speed, chain slowdown, lives, and scoring live in `docs/zoo-keeper-core.js`; canvas art, HUD, touch pad, log, effects, best score, and result card live in `docs/zoo-keeper.js`.
