# Manhole, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/manhole-game-and-watch-core.js`](../../docs/manhole-game-and-watch-core.js), [`docs/manhole-game-and-watch.js`](../../docs/manhole-game-and-watch.js), and [`docs/manhole-game-and-watch.html`](../../docs/manhole-game-and-watch.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/manhole-game-and-watch.html`](../../docs/manhole-game-and-watch.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/manhole-game-and-watch.html`.
- **Controls:** Hold Up/Down arrows or W/S to slide the cover; R restarts. On touch, hold the Up or Down button.
- **Rules:** Four walkway lanes sit at y = 190, 302, 414, 526 with a gap at x = 360. Slide the cover at 520 px/s between y = 190 and 526. The cover protects a gap only while its center is within 26 px of that lane's y. Walkers spawn at the left or right edge of a random lane and walk toward/through the central gap; when one crosses x = 360 while covered they pass, otherwise they fall and cost one life. Each walker who exits the far side scores 100. Every save raises walker speed (108 + 3.1/save, capped at 235 px/s) and shortens spawn intervals from 1.35 s toward 0.55 s. You have three lives; losing all ends the shift. The best score is stored under `wlmg-manhole-best`.
- **Not in v0.1:** The original's LCD segments, multi-level/girder layout, Game A/Game B alarm modes, and beeps.
- **Assets and credits:** All original canvas art (city silhouettes, street lamps, four concrete walkways with numbered tags, hazard-striped open gaps with pulsing red warnings, sliding metal cover lid with grid pattern, colorful swinging-arm walkers with check marks after crossing, particles, rings, popups, and banners).
- **What I learned:** A single moving cover across four lanes turns timing into resource allocation, and drawing pulsing warnings directly on threatened gaps keeps attention where the action is.
- **Tuning:** Lane geometry, cover speed/half-size, spawn interval, walker speeds, crossing checks, lives, scoring, and logs live in `docs/manhole-game-and-watch-core.js`; scene/walker/cover rendering, HUD, input, effects, best score, and result card live in `docs/manhole-game-and-watch.js`.
