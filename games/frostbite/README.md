# Frostbite, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/frostbite-core.js`](../../docs/frostbite-core.js), [`docs/frostbite.js`](../../docs/frostbite.js), and [`docs/frostbite.html`](../../docs/frostbite.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/frostbite.html`](../../docs/frostbite.html) directly, or serve the published folder:

  ```bash
  python3 -m http.server 8000 --directory docs
  # then open http://localhost:8000/frostbite.html
  ```

- **Controls:** Hold Left/Right or A/D to slide along a floe or bank. Press Up/Down or W/S to hop one row at a time; the on-screen Up/Down buttons do the same on touch. R starts a new game. On touch, hold left/right and tap up/down.
- **Rules:** Five rows span the river: bottom bank, four lanes of drifting ice floes, and the top bank. You can only hop into a river lane when a floe is under your position. Standing on a floe carries you with it; Left/Right nudges your position within the floe. Each floe holds one item: a glowing ice block, a fish, or a crab. Collect every ice block to complete the igloo (4, 5, or 6 blocks across the three rivers). Fish add 100 points and 4 seconds of warmth up to a 52-second cap. A crab costs a life unless you are invulnerable; the temperature also drops continuously and at zero costs a life, resets you to the bottom bank, and restores the temperature to 30 seconds. After every block is collected, hop to the top bank to clear the river. Three rivers, three lives.
- **Scoring:** Ice blocks and fish are worth 100 each. Clearing a river adds 500 times the river number. Finishing the third adds 1,500 plus 250 per remaining life. The best final score is stored in `localStorage` under `wlmg-frostbite-best`.
- **Not in v0.1:** The original arcade's exact floes, jumping fish, clams, birds, bonus items, music, and two-player mode. All three rivers use the same four-lane floe river with faster floes, more blocks, and a shorter starting temperature.
- **Assets and credits:** No external assets. The snowy sky, pines, banks, igloo, river water, moving floes, ice blocks, fish, crabs, explorer, particles, and banners are drawn on a canvas. This is an original small interpretation of crossing moving ice floes to collect blocks, catch fish, and build an igloo against a temperature clock.
- **What I learned:** The route moves under you: a floe is only useful while it is under your feet, and every hop has to land on one already passing, so the route is a timing window rather than a line on a map. Warmth is a second score: fish do not just add points, they buy time against the dropping temperature, so a detour for a fish is a bet that the extra seconds are worth more than the safer line.
- **Tuning:** Row layout, floe speeds, block/fish/crab counts, temperature limits, lives, and scoring live in `docs/frostbite-core.js`; canvas art, river and floe rendering, HUD, touch controls, log, effects, best score, and result card live in `docs/frostbite.js`.
