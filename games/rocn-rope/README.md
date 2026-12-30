# Roc'n Rope, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/rocn-rope-core.js`](../../docs/rocn-rope-core.js), [`docs/rocn-rope.js`](../../docs/rocn-rope.js), and [`docs/rocn-rope.html`](../../docs/rocn-rope.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/rocn-rope.html`](../../docs/rocn-rope.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/rocn-rope.html
  ```

- **Controls:** Press Space or Enter to release the rope while swinging. R starts a new game. On touch, tap Release.
- **Rules:** While attached, the climber swings back and forth automatically. Release on the rising side of the swing toward the next anchor; passing close enough latches on automatically. Touching a roc or falling costs one of three lives and returns the climber to the last anchor. Reach the summit anchor on all three cliffs.
- **Scoring:** Each new anchor is worth 100. Clearing a cliff adds 500 times the cliff number. Finishing the third cliff adds 2,000 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-rocn-rope-best`.
- **Not in v0.1:** The original side-view stages, walking platforms, harpoon enemies, music, bonus items, and two-player mode. All three cliffs use the same swing-and-latch loop with faster swings, longer anchor chains, and more rocs.
- **Assets and credits:** No external assets. The night sky, moon, cliff face, anchors, rope, climber, rocs, particles, and banners are drawn on a canvas. This is an original small interpretation of swinging on a rope to climb.
- **What I learned:** Release timing is the whole verb: holding on is automatic, but letting go on the rising side of the swing decides whether the arc reaches the next anchor. A safety anchor also keeps failure fair: a roc or a missed release costs a life and returns the climber to the last anchor instead of restarting the cliff.
- **Tuning:** Gravity, swing angle, rope length, grab radius, cliff layouts, bird speeds, lives, and scoring live in `docs/rocn-rope-core.js`; canvas art, rope and trail effects, HUD, Release button, log, best score, and result card live in `docs/rocn-rope.js`.
