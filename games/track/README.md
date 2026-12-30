# Track & Field, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/track-core.js`](../../docs/track-core.js), [`docs/track.js`](../../docs/track.js), and [`docs/track.html`](../../docs/track.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/track.html`](../../docs/track.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/track.html
  ```

- **Controls:** Wait for GO, then alternate the left and right arrows (or A and D). On touch, tap the two large arrow buttons alternately. R starts a new race.
- **Rules:** The race is 100 metres. The countdown is 3.2 seconds; any run input before GO is a false start and the race must restart. After GO, each alternating press adds speed, while friction constantly reduces it. Cross the finish line to record a time.
- **Scoring:** The result is your finish time in seconds. The best time is stored in `localStorage` under `wlmg-track-best`.
- **Not in v0.1:** Long jump, javelin, hurdles, multiple heats, difficulty levels, ghost runners, sound, and online leaderboards.
- **Assets and credits:** No external assets. The track, stadium, crowd, runner, and countdown are drawn on a canvas. This is an original small interpretation of the classic track-and-field button-masher.
- **What I learned:** The countdown is a real timing window, not decoration: starting early has a consequence. The race itself is a simple balance between a fixed impulse per alternating press and friction applied every frame.
- **Tuning:** Distance, maximum speed, friction, step impulse, countdown length, and minimum step gap live in `docs/track-core.js`; canvas art, runner animation, start/false-start overlays, step buttons, best time, and HUD live in `docs/track.js`.
