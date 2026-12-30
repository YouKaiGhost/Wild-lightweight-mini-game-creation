# Hangman, but small

**English** · [中文](README.zh-CN.md)

- **Status:** Playable · v0.1
- **Language:** HTML, CSS, JavaScript
- **Engine / runtime:** Browser; no build step
- **Source:** [`docs/hangman-core.js`](../../docs/hangman-core.js), [`docs/hangman.js`](../../docs/hangman.js), and [`docs/hangman.html`](../../docs/hangman.html). The playable copy lives in `docs/` because GitHub Pages publishes that folder.
- **How to run:** Open [`docs/hangman.html`](../../docs/hangman.html), or run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/hangman.html`.
- **Controls:** Press any letter A–Z on the keyboard or click/tap the on-screen A–Z letter buttons. Escape starts a new game (R is a guessable letter). The New game button also restarts at any time.
- **Rules:** Endless word rounds from a 26-word English word bank in six categories (animal, food, nature, object, place, people), each with a localized category and hint. Each word allows six wrong letters; every wrong letter adds one part to the chalk gallows figure (head, torso, two arms, two legs). A correct letter reveals every matching tile and pays 20 points plus 10 for each extra occurrence in the same guess. Guessing the last missing letter completes the word and pays a 100-point bonus plus 25 for each unused miss; a short 1.3 s pause follows, then a new word starts with misses and guessed letters reset. Duplicate or non-letter guesses cost nothing. Six wrong letters complete the gallows and end the run with the current score. The shuffled 26-word deck is used without repeats before reshuffling. Best score is saved under `wlmg-hangman-best`.
- **Not in v0.1:** Two-player play, custom word lists, difficulty settings, hangman animations beyond the six chalk parts, and sound.
- **Assets and credits:** All original canvas art (moonlit starfield, hills, wooden gallows with swaying rope, chalk stick figure built from six parts with a red-eyed final state, clue board with category pill, wrapped hint, wrong-letter chips and miss pips, animated letter tiles, particle/confetti effects, popups, and banners) plus CSS letter keyboard, legend, and card styling.
- **What I learned:** One `guess(letter)` path shared by physical keys and on-screen buttons keeps keyboard and touch identical, while paying a larger bonus for unused misses turns each word into a small risk/reward decision.
- **Tuning:** Word bank and categories, scoring, six-miss limit, round delay, deck reshuffle, and counts live in `docs/hangman-core.js`; canvas drawing, letter keyboard, HUD, localized clue/hint/log rendering, events, best score, and result card live in `docs/hangman.js`.
