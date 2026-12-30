# Red Baron, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/red-baron-core.js`](../../docs/red-baron-core.js), [`docs/red-baron.js`](../../docs/red-baron.js), and [`docs/red-baron.html`](../../docs/red-baron.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/red-baron.html`](../../docs/red-baron.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/red-baron.html`.
- **Controls:** Left/Right arrows or A/D yaw; Up/Down arrows or W/S climb/dive; Space, X, or K fires; R restarts. On touch, hold the direction buttons and tap Fire.
- **Rules:** A 60-second sortie. Aim is clamped to ±0.72 rad yaw (1.1 rad/s) and ±0.36 rad pitch (0.78 rad/s), shifting projected targets by 520 px/rad and rolling the horizon. Fire has a 0.22 s cooldown and hits the nearest target whose screen distance is inside its radius, which scales as min(64, 14000/range for planes or 15600/range for balloons) + 18 px. Biplanes are worth 200 points and close at 300 units/s; balloons are worth 100 and close at 210 units/s. Targets spawn every roughly 0.6–1.1 s (faster as score rises) and leave once range drops below 100. When the timer reaches zero the sortie ends and the final score is saved. The best score is stored under `wlmg-red-baron-best`.
- **Not in v0.1:** The original's vector arcade cabinet, multiple enemy ace behaviors, bombing runs, and sound.
- **Assets and credits:** All original canvas art (dusk sky with stars, drifting clouds, sun glow, tilted horizon hills, scrolling perspective fields, clouds, red/cream biplanes with roundels and propellers, striped balloons, cockpit struts, crosshair and lock ring, particles, rings, popups, and banners).
- **What I learned:** Rotating and rolling the world around a fixed crosshair makes steering and aiming the same action, while range-scaled hit radii reward lining up early and firing as targets close.
- **Tuning:** Aim speeds/limits, projection, hit radii, spawning, target closure/pass range, scoring, cooldown, and logs live in `docs/red-baron-core.js`; backdrop/plane/balloon rendering, crosshair, HUD, input, effects, best score, and result card live in `docs/red-baron.js`.
