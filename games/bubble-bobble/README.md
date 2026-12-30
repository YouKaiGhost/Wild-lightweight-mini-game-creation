# Bubble Bobble, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/bubble-bobble-core.js`](../../docs/bubble-bobble-core.js), [`docs/bubble-bobble.js`](../../docs/bubble-bobble.js), and [`docs/bubble-bobble.html`](../../docs/bubble-bobble.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/bubble-bobble.html`](../../docs/bubble-bobble.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/bubble-bobble.html
  ```

- **Controls:** Left/Right or A/D move. Space or Up jumps. F or X blows a bubble. R starts a new game. On touch, hold ◀ or ▶ to move, hold Jump to leap, and hold Bubble to blow.
- **Rules:** Clear each one-screen room of monsters. Bubbles travel forward and then float upward; a bubble that touches a monster traps it. Touch a trapped bubble to pop it, or let it reach the ceiling. Popping a trapped bubble scores points. A monster that touches the player costs a life and resets the room, while score and remaining lives carry forward. Clearing every monster advances to the next room with a bonus and a faster mix of monsters. The run ends when all three lives are gone.
- **Scoring:** Trapped monsters are worth 100–150 points depending on type, and each room clear adds 250. The best final score is stored in `localStorage` under `wlmg-bubble-bobble-best`.
- **Not in v0.1:** Two-player mode, fruit, water, boss rooms, secrets, sound, and online scores.
- **Assets and credits:** No external assets. The room, moon, shelves, dragon, monsters, bubbles, and particles are drawn on a canvas. This is an original small interpretation of the bubble-platform loop.
- **What I learned:** A bubble is a tiny state machine — travelling, floating, trapped, popped — and keeping those states separate makes a busy room readable. Resetting only the room on death gives the player a clean retry without erasing the run's history.
- **Tuning:** Room size, platforms, player speed/jump, gravity, bubble speeds, cooldown, lives, enemy counts/speeds, and room bonus live in `docs/bubble-bobble-core.js`; canvas art, HUD, touch controls, effects, best score, and overlays live in `docs/bubble-bobble.js`.
