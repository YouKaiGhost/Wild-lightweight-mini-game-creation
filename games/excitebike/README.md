# Excitebike, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/excitebike-core.js`](../../docs/excitebike-core.js), [`docs/excitebike.js`](../../docs/excitebike.js), and [`docs/excitebike.html`](../../docs/excitebike.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/excitebike.html`](../../docs/excitebike.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/excitebike.html
  ```

- **Controls:** Up arrow / W throttle, down arrow / S brake, left and right arrows (or A / D) tilt the bike in the air. After a ramp, hold the right arrow (or Lean →) until the nose comes down and the bike is level, then release. R starts a new race. On touch, hold Throttle or Brake and tap Lean ← / → in the air.
- **Rules:** Race two laps over four dirt ramps. The crest of a ramp launches the bike with the ramp's upward speed; gravity and the landing slope do the rest. While airborne, lean to match the slope you will land on; for a flat landing, hold right until the bike is level. Land within about 31 degrees of the slope or crash, lose most of your speed, and take a short recovery. Throttle builds engine heat; releasing it cools the engine. At 100% heat the engine cuts out for 1.5 seconds. The finish line ends the race and records your time.
- **Scoring:** There is no point score. The result is your finish time, and the best time is stored in `localStorage` under `wlmg-excitebike-best`. The timer keeps running through crashes and overheating.
- **Not in v0.1:** Multiple tracks, ghost replays, CPU opponents, a track editor, wheelies, sound, and online leaderboards.
- **Assets and credits:** No assets from the original game. Inspired by Nintendo's Excitebike; the sky, hills, track, bike, rider, dust, and banners here are drawn on a canvas.
- **What I learned:** A jump does not need a bespoke animation. The ramp hands the bike an upward velocity, gravity integrates it, and the only extra rule is comparing the bike's pitch with the landing slope. Heat works the same way in reverse: it is a second resource that makes one button into a rhythm.
- **Tuning:** Track points, lap count, speed, gravity, launch and landing rules, heat rates, and timing live in `docs/excitebike-core.js`; camera, canvas art, particles, controls, HUD, heat bar, best time, and overlays live in `docs/excitebike.js`.
