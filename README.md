# Wild Lightweight Mini-Game Creation

**English** · [中文](README.zh-CN.md)

> Small games. Wild ideas.

A beginner's public workshop for tiny games and classic recreation attempts — in any language, on any engine. Everything is intentionally small: one screen, one mechanic, one sitting.

[All games](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/games.html) · [Play Snake](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/) · [Design notes](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/#notes) · [Asset guide](assets/README.md) · [Feedback log](FEEDBACK.md)

---

## What is this?

This repository is a learning log, not a studio. I am rebuilding small games with whatever is smallest for the job — currently plain HTML, CSS, and JavaScript — to practice the whole loop:

1. Pick one mechanic.
2. Build a rough prototype.
3. Play it.
4. Write down what broke.
5. Make a smaller, better version.

The rule is not "use this stack." The rule is "finish something small." If a game needs a menu to explain itself, it probably belongs in the next prototype.

## Any language, any engine

The workshop is deliberately engine-agnostic. The 200 browser demos are plain HTML, CSS, and JavaScript because that is the smallest thing that runs anywhere — not a requirement. Use Godot, Unity, Unreal, Pygame, LÖVE, Raylib, a terminal, or whatever helps you finish one screen.

- **Current demos:** `docs/` — one bilingual workshop page, a games index, and 200 playable demos listed below.
- **Future prototypes:** one folder per game under [`games/`](games/), with a README that explains the language, engine, run steps, controls, and credits.
- **Classic shortlist:** [`CLASSIC-GAMES.md`](CLASSIC-GAMES.md) — 194 old, small games to mine for the next one-screen prototype: 183 across five categories, 2 low-risk variants, and 9 not to start with yet; 180 are marked built and 5 quick picks remain open.
- **Shared resources:** [`assets/`](assets/) — images, audio, fonts, models, references, and license records.

There is no required language, engine, or build system.

## Play the current demos

Every game below runs in the browser with keyboard and touch controls. Open the games index to browse, or expand the full list to jump straight to a title.

<details>
<summary><strong>All playable demos (200 games + index)</strong></summary>

- [Games index](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/games.html)
- [Live site](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/)
- [Pong](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/pong.html)
- [Memory](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/memory.html)
- [Breakout](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/breakout.html)
- [Xiangqi](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/xiangqi.html)
- [Chess](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/chess.html)
- [Minesweeper](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/minesweeper.html)
- [2048](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/2048.html)
- [Tetris](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/tetris.html)
- [Connect Four](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/connect4.html)
- [Pool](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/pool.html)
- [Go](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/go.html)
- [Gomoku](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/gomoku.html)
- [Jump Jump](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/jump.html)
- [Dino Run](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/dino.html)
- [Pac-Man](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/pacman.html)
- [Space Invaders](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/invaders.html)
- [Sokoban](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/sokoban.html)
- [Sudoku](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/sudoku.html)
- [Cut the Rope](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/cut-rope.html)
- [Mastermind](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/mastermind.html)
- [Asteroids](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/asteroids.html)
- [Q*bert](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/qbert.html)
- [Pipe Dream](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/pipe-dream.html)
- [Lemonade Stand](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/lemonade.html)
- [Frogger](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/frogger.html)
- [Lode Runner](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/lode-runner.html)
- [Marble Madness](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/marble-madness.html)
- [Bomberman](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/bomberman.html)
- [Lunar Lander](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/lunar-lander.html)
- [Hunt the Wumpus](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/wumpus.html)
- [15-puzzle](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/15-puzzle.html)
- [Othello](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/othello.html)
- [Dr. Mario](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/dr-mario.html)
- [Boulder Dash](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/boulder.html)
- [Dots and Boxes](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/dots.html)
- [Missile Command](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/missile.html)
- [Checkers](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/checkers.html)
- [Joust](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/joust.html)
- [Chip's Challenge](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/chips.html)
- [Nim](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/nim.html)
- [Battleship](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/battleship.html)
- [Centipede](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/centipede.html)
- [Klondike Solitaire](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/klondike.html)
- [Excitebike](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/excitebike.html)
- [Lights Out](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/lights-out.html)
- [Tic-tac-toe](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/tic-tac-toe.html)
- [Game of Life](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/life.html)
- [SameGame](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/samegame.html)
- [Duck Hunt](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/duck-hunt.html)
- [Tank](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/tank.html)
- [Track & Field](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/track.html)
- [Mahjong Solitaire](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/mahjong.html)
- [Punch-Out!!](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/punch-out.html)
- [Choplifter](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/choplifter.html)
- [Hammurabi](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/hammurabi.html)
- [Klax](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/klax.html)
- [Spy Hunter](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/spy-hunter.html)
- [Spacewar!](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/spacewar.html)
- [Bubble Bobble](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/bubble-bobble.html)
- [Arkanoid](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/arkanoid.html)
- [Columns](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/columns.html)
- [Robotron 2084](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/robotron.html)
- [Puzzle Bobble](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/puzzle-bobble.html)
- [Oregon Trail](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/oregon-trail.html)
- [Puyo Puyo](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/puyo-puyo.html)
- [Zork](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/zork.html)
- [Rogue](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/rogue.html)
- [Dig Dug](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/dig-dug.html)
- [Tron](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/tron.html)
- [Paperboy](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/paperboy.html)
- [BurgerTime](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/burger-time.html)
- [Defender](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/defender.html)
- [Mappy](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/mappy.html)
- [Pengo](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/pengo.html)
- [Rampage](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/rampage.html)
- [Berzerk](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/berzerk.html)
- [Star Castle](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/star-castle.html)
- [Solar Fox](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/solar-fox.html)
- [Qix](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/qix.html)
- [Lady Bug](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/lady-bug.html)
- [Time Pilot](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/time-pilot.html)
- [Wizard of Wor](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/wizard-of-wor.html)
- [Sinistar](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/sinistar.html)
- [Rally-X](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/rally-x.html)
- [Galaga](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/galaga.html)
- [Pooyan](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/pooyan.html)
- [Scramble](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/scramble.html)
- [Congo Bongo](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/congo-bongo.html)
- [Tutankham](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/tutankham.html)
- [Bosconian](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/bosconian.html)
- [Mousetrap](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/mousetrap.html)
- [Arabian](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/arabian.html)
- [Venture](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/venture.html)
- [Juno First](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/juno-first.html)
- [Frenzy](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/frenzy.html)
- [Zaxxon](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/zaxxon.html)
- [Jungle Hunt](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/jungle-hunt.html)
- [Pepper II](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/pepper-ii.html)
- [Front Line](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/front-line.html)
- [Zoo Keeper](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/zoo-keeper.html)
- [Bagman](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/bagman.html)
- [Bank Panic](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/bank-panic.html)
- [Circus Charlie](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/circus-charlie.html)
- [Roc'n Rope](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/rocn-rope.html)
- [Mikie](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/mikie.html)
- [Tapper](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/tapper.html)
- [Popeye](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/popeye.html)
- [Timber](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/timber.html)
- [Donkey Kong Jr.](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/donkey-kong-jr.html)
- [Food Fight](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/food-fight.html)
- [Domino Man](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/domino-man.html)
- [Kangaroo](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/kangaroo.html)
- [Lock 'n' Chase](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/lock-n-chase.html)
- [Elevator Action](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/elevator-action.html)
- [Anteater](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/anteater.html)
- [Flicky](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/flicky.html)
- [Donkey Kong](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/donkey-kong.html)
- [Space Panic](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/space-panic.html)
- [Blue Print](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/blue-print.html)
- [The Pit](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/the-pit.html)
- [Swimmer](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/swimmer.html)
- [Mario Bros.](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/mario-bros.html)
- [Frostbite](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/frostbite.html)
- [Keystone Kapers](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/keystone-kapers.html)
- [Moon Patrol](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/moon-patrol.html)
- [Amidar](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/amidar.html)
- [Gyruss](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/gyruss.html)
- [Carnival](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/carnival.html)
- [Mr. Do!](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/mr-do.html)
- [Space Zap](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/space-zap.html)
- [Pole Position](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/pole-position.html)
- [Bump 'n' Jump](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/bump-n-jump.html)
- [Loco-Motion](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/loco-motion.html)
- [Phoenix](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/phoenix.html)
- [Yars' Revenge](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/yars-revenge.html)
- [Nibbler](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/nibbler.html)
- [Moon Cresta](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/moon-cresta.html)
- [Kung-Fu Master](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/kung-fu-master.html)
- [Crystal Castles](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/crystal-castles.html)
- [Gradius](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/gradius.html)
- [Ghosts 'n Goblins](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/ghosts-n-goblins.html)
- [Warlords](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/warlords.html)
- [River Raid](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/river-raid.html)
- [Pitfall!](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/pitfall.html)
- [Galaxian](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/galaxian.html)
- [Donkey Kong 3](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/donkey-kong-3.html)
- [Bomb Jack](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/bomb-jack.html)
- [Xevious](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/xevious.html)
- [Make Trax](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/make-trax.html)
- [Spelunker](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/spelunker.html)
- [Snow Bros.](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/snow-bros.html)
- [Rainbow Islands](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/rainbow-islands.html)
- [Montezuma's Revenge](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/montezuma.html)
- [Solomon's Key](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/solomon.html)
- [Balloon Fight](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/balloon-fight.html)
- [Bubble Ghost](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/bubble-ghost.html)
- [Ice Climber](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/ice-climber.html)
- [Wrecking Crew](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/wrecking-crew.html)
- [Nuts & Milk](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/nuts-milk.html)
- [Hunchback](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/hunchback.html)
- [Oil's Well](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/oils-well.html)
- [The Fairyland Story](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/fairyland.html)
- [Antarctic Adventure](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/antarctic.html)
- [Adventures of Lolo](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/lolo.html)
- [Chack'n Pop](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/chack.html)
- [Clu Clu Land](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/cluclu.html)
- [H.E.R.O.](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/hero.html)
- [Kaboom!](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/kaboom.html)
- [Battle City](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/battle.html)
- [Tempest](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/tempest.html)
- [Seaquest](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/seaquest.html)
- [Chuckie Egg](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/chuckie-egg.html)
- [Ms. Pac-Man](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/ms-pac-man.html)
- [Demon Attack](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/demon-attack.html)
- [Dodge 'Em](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/dodge-em.html)
- [Night Driver](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/night-driver.html)
- [Omega Race](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/omega-race.html)
- [Stampede](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/stampede.html)
- [Adventure](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/adventure.html)
- [Video Pinball](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/video-pinball.html)
- [3-D Tic-Tac-Toe](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/3d-tic-tac-toe.html)
- [Red Baron](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/red-baron.html)
- [Gorf](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/gorf.html)
- [Reactor](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/reactor.html)
- [Crazy Climber](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/crazy-climber.html)
- [Turtles](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/turtles.html)
- [Fire](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/fire-game-and-watch.html)
- [Octopus](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/octopus-game-and-watch.html)
- [Manhole](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/manhole-game-and-watch.html)
- [Home Run](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/home-run.html)
- [Miniature Golf](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/miniature-golf.html)
- [Circus Atari](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/circus-atari.html)
- [Gun Fight](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/gun-fight.html)
- [Speed Race](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/speed-race.html)
- [Skiing](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/skiing.html)
- [Ice Hockey](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/ice-hockey.html)
- [Karate Champ](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/karate-champ.html)
- [Mystery House](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/mystery-house.html)
- [Hangman](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/hangman.html)

</details>

### Run locally

```bash
git clone https://github.com/YouKaiGhost/Wild-lightweight-mini-game-creation.git
cd Wild-lightweight-mini-game-creation
python3 -m http.server 8000 --directory docs
# then open http://localhost:8000 or http://localhost:8000/games.html
```

The interface is English by default. Use the **中文 / EN** button in the header to switch languages. The choice is stored in `localStorage`.

## Project layout

```text
.
├── assets/              # shared images, audio, fonts, models, references, credits
├── docs/                # bilingual site, games index, and playable demos
├── games/               # one folder per prototype, any language or engine
├── README.md
├── README.zh-CN.md
└── LICENSE
```

## Assets

All shared resources live in [`assets/`](assets/). The folder guide explains naming, formats, licenses, size limits, and how to credit third-party work:

- [Asset guide (English)](assets/README.md)
- [资源说明（中文）](assets/README.zh-CN.md)
- [Credits log](assets/CREDITS.md)

The short version: only commit assets you have the right to use, add every third-party file to `assets/CREDITS.md`, prefer engine-neutral formats, and keep large raw exports out of Git. If a web game published from `docs/` needs an asset at runtime, copy it into the published folder — GitHub Pages does not serve the top-level `assets/` directory.

## Recreation log

<details>
<summary><strong>All 200 entries</strong></summary>

- **[Snake](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/)** · *Playable · v0.1* · Grid movement, input buffering, the feeling of a near miss
- **[Pong](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/pong.html)** · *Playable · v0.1* · Continuous collision, and a fair CPU built from limits
- **[Memory](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/memory.html)** · *Playable · v0.1* · Turn-based state and accessibility are the whole game
- **[Breakout](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/breakout.html)** · *Playable · v0.1* · Brick collisions are mostly one question: which axis to flip
- **[Xiangqi](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/xiangqi.html)** · *Playable · v0.2* · Depth-three alpha-beta, plus material, mobility, and king safety
- **[International chess](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/chess.html)** · *Playable · v0.2* · Depth-three alpha-beta, with castling and en passant in the search
- **[Minesweeper](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/minesweeper.html)** · *Playable · v0.1* · A safe first click and an iterative flood fill
- **[2048](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/2048.html)** · *Playable · v0.1* · Compress, merge once, then spawn only after a real move
- **[Tetris](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/tetris.html)** · *Playable · v0.1* · Rotate by collision test; clear full rows from the bottom
- **[Connect Four](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/connect4.html)** · *Playable · v0.1* · Gravity picks the row; four directions check the win
- **[Pool](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/pool.html)** · *Playable · v0.2* · Six-ball practice plus a 15-ball 8-ball AI match on one physics table
- **[Go](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/go.html)** · *Playable · v0.1* · Groups, liberties, captures, simple ko, passes, and area scoring
- **[Gomoku](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/gomoku.html)** · *Playable · v0.1* · One-ply pattern scoring, immediate wins and blocks, and five-in-a-row detection
- **[Jump Jump](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/jump.html)** · *Playable · v0.1* · Charge, release, isometric camera movement, and a local best
- **[Dino Run](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/dino.html)** · *Playable · v0.1* · Jump, duck, timed spawn gaps, and an endless speed curve
- **[Pac-Man](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/pacman.html)** · *Playable · v0.1* · Four ghost targets, power-pellet timing, lives, and level progression
- **[Space Invaders](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/invaders.html)** · *Playable · v0.1* · Shared grid timing, scarce shots, enemy fire, and wave progression
- **[Sokoban](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/sokoban.html)** · *Playable · v0.1* · Snapshots, exact undo, push counting, and seven hand-built levels
- **[Sudoku](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/sudoku.html)** · *Playable · v0.1* · Locked givens, candidate notes, mistakes, timer, and solved-state validation
- **[Cut the Rope](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/cut-rope.html)** · *Playable · v0.1* · Distance-constraint ropes, swipe cutting, star pickups, and three trial levels
- **[Mastermind](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/mastermind.html)** · *Playable · v0.1* · Six colors, exact/near feedback, duplicate-aware scoring, and a local best
- **[Asteroids](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/asteroids.html)** · *Playable · v0.1* · Screen wrap, inertial thrust, splitting rocks, waves, and a local best
- **[Q*bert](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/qbert.html)** · *Playable · v0.1* · Isometric hops, tile flipping, one descending enemy, and three rounds
- **[Pipe Dream](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/pipe-dream.html)** · *Playable · v0.1* · Timed piece placement, rotation, bitmask connectivity, and a flowing path
- **[Lemonade Stand](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/lemonade.html)** · *Playable · v0.1* · Price, stock, weather, ten daily reports, and a local best final cash
- **[Frogger](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/frogger.html)** · *Playable · v0.1* · Moving logs and cars, three homes, three levels, and a local best
- **[Lode Runner](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/lode-runner.html)** · *Playable · v0.1* · Turn-based ladders, diggable holes, one guard, and three levels
- **[Marble Madness](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/marble-madness.html)** · *Playable · v0.1* · Tilt physics, friction, holes, slopes, timed courses, and a local best
- **[Bomberman](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/bomberman.html)** · *Playable · v0.1* · Grid bombs, chain reactions, breakable bricks, three waves, and a local best
- **[Lunar Lander](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/lunar-lander.html)** · *Playable · v0.1* · Gravity, fuel, three pads, soft-landing tolerances, and a local best
- **[Hunt the Wumpus](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/wumpus.html)** · *Playable · v0.1* · Twelve rooms, warnings, bats, pits, a hidden Wumpus, and a command loop
- **[15-puzzle](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/15-puzzle.html)** · *Playable · v0.1* · A solvable 4x4 shuffle, a move counter, a timer, and a local best
- **[Othello](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/othello.html)** · *Playable · v0.1* · An 8x8 board, line flips, pass turns, a weighted AI, and a local best
- **[Dr. Mario](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/dr-mario.html)** · *Playable · v0.1* · Two-color capsules, virus matching, gravity chains, and a local best
- **[Boulder Dash](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/boulder.html)** · *Playable · v0.1* · Three caves, dirt digging, diamonds, falling rocks, and a locked exit
- **[Dots and Boxes](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/dots.html)** · *Playable · v0.1* · Edge claims, extra turns, box scores, and a chain-aware AI
- **[Missile Command](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/missile.html)** · *Playable · v0.1* · Three waves, six cities, limited ammo, and circular interception
- **[Checkers](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/checkers.html)** · *Playable · v0.1* · Forced captures, multi-jumps, kings, and a cautious AI
- **[Joust](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/joust.html)** · *Playable · v0.1* · Flap physics, one-way platforms, height-based duels, and three waves
- **[Chip's Challenge](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/chips.html)** · *Playable · v0.1* · Three tile levels with chips, keys, doors, hazards, and a local best
- **[Nim](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/nim.html)** · *Playable · v0.1* · Three piles, normal/misère rules, and an optimal minimax AI
- **[Battleship](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/battleship.html)** · *Playable · v0.1* · 8x8 manual placement, hidden fleets, and a hunt/target AI
- **[Centipede](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/centipede.html)** · *Playable · v0.1* · A mushroom field, a following centipede, three waves, and a local best
- **[Klondike Solitaire](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/klondike.html)** · *Playable · v0.1* · Draw-one stock, seven columns, four foundations, and a local best
- **[Excitebike](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/excitebike.html)** · *Playable · v0.1* · Two-lap side-view time trial with ramps, pitch control, and heat
- **[Lights Out](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/lights-out.html)** · *Playable · v0.1* · A 5x5 toggle puzzle with inverse presses and a best move count
- **[Tic-tac-toe](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/tic-tac-toe.html)** · *Playable · v0.1* · A perfect minimax AI and a persistent win/draw/loss record
- **[Game of Life](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/life.html)** · *Playable · v0.1* · A 30x20 B3/S23 automaton with drawing, speed, and step controls
- **[SameGame](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/samegame.html)** · *Playable · v0.1* · Flood-fill groups, gravity, column collapse, and score planning
- **[Duck Hunt](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/duck-hunt.html)** · *Playable · v0.1* · Ten ducks, three shells each, pointer aiming, and a local best
- **[Tank](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/tank.html)** · *Playable · v0.1* · A 15x15 maze duel with bouncing shells and first-to-three rounds
- **[Track & Field](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/track.html)** · *Playable · v0.1* · A 100m dash with a start timing window and alternating run keys
- **[Mahjong Solitaire](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/mahjong.html)** · *Playable · v0.1* · A 56-tile, three-layer matching puzzle with free-tile rules
- **[Punch-Out!!](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/punch-out.html)** · *Playable · v0.1* · Read tells, dodge, and punch the counter window
- **[Choplifter](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/choplifter.html)** · *Playable · v0.1* · Land, rescue four at a time, and return under tank fire
- **[Hammurabi](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/hammurabi.html)** · *Playable · v0.1* · Balance land, food, and seed across ten random harvests
- **[Klax](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/klax.html)** · *Playable · v0.1* · Catch tiles in a queue, stack a 5x5 rack, and clear three-way lines
- **[Spy Hunter](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/spy-hunter.html)** · *Playable · v0.1* · Steer a highway, shoot traffic, drop oil, and chase the weapons van
- **[Spacewar!](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/spacewar.html)** · *Playable · v0.1* · Orbit a gravity star, thrust with inertia, and duel with torpedoes
- **[Bubble Bobble](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/bubble-bobble.html)** · *Playable · v0.1* · Trap room monsters in bubbles, pop them, and clear each shelf
- **[Arkanoid](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/arkanoid.html)** · *Playable · v0.1* · Bounce through bricks, catch power-ups, and fight a boss every third stage
- **[Columns](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/columns.html)** · *Playable · v0.1* · Drop and rotate triplets, match four ways, and build chain clears
- **[Robotron 2084](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/robotron.html)** · *Playable · v0.1* · Twin-stick arena shooting, human rescues, and wave pressure
- **[Puzzle Bobble](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/puzzle-bobble.html)** · *Playable · v0.1* · Bounce bubbles into a hex wall, match three, and manage the ceiling
- **[Oregon Trail](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/oregon-trail.html)** · *Playable · v0.1* · Choose a pace, manage food and health, and answer trail events
- **[Puyo Puyo](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/puyo-puyo.html)** · *Playable · v0.1* · Drop pairs, match four, and build gravity-driven chains
- **[Zork](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/zork.html)** · *Playable · v0.1* · Explore seven rooms, parse commands, and escape with the jewel
- **[Rogue](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/rogue.html)** · *Playable · v0.1* · Cross procedural dungeon floors with bump combat and supplies
- **[Dig Dug](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/dig-dug.html)** · *Playable · v0.1* · Dig tunnels, pump enemies, and drop rocks across three stages
- **[Tron](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/tron.html)** · *Playable · v0.1* · Turn light cycles, avoid neon trails, and win the first two rounds
- **[Paperboy](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/paperboy.html)** · *Playable · v0.1* · Ride a scrolling street, time deliveries, and dodge hazards
- **[BurgerTime](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/burger-time.html)** · *Playable · v0.1* · Climb platforms, drop ingredients, stun food enemies, and build burgers
- **[Defender](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/defender.html)** · *Playable · v0.1* · Fly a wrap-around sector, read the radar, and rescue humans
- **[Mappy](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/mappy.html)** · *Playable · v0.1* · Bounce through a mansion, close doors on cats, and recover stolen items
- **[Pengo](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/pengo.html)** · *Playable · v0.1* · Push ice blocks, crush Sno-Bees, and chase the diamond
- **[Rampage](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/rampage.html)** · *Playable · v0.1* · Climb the city, punch the towers down, and survive the army
- **[Berzerk](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/berzerk.html)** · *Playable · v0.1* · Clear robot rooms, unlock the exit, and outrun Evil Otto
- **[Star Castle](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/star-castle.html)** · *Playable · v0.1* · Break through rotating shield rings and shoot the core
- **[Solar Fox](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/solar-fox.html)** · *Playable · v0.1* · Sweep a star grid while foxes cross the lanes and fire
- **[Qix](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/qix.html)** · *Playable · v0.1* · Draw trails, close loops, and claim the room
- **[Lady Bug](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/lady-bug.html)** · *Playable · v0.1* · Turn rotating gates, collect flowers, and dodge bugs
- **[Time Pilot](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/time-pilot.html)** · *Playable · v0.1* · Fly five eras, scatter formations, and rescue parachutists
- **[Wizard of Wor](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/wizard-of-wor.html)** · *Playable · v0.1* · Read the radar, clear the arena, and hunt the wizard
- **[Sinistar](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/sinistar.html)** · *Playable · v0.1* · Mine crystals while a boss assembles, then break it
- **[Rally-X](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/rally-x.html)** · *Playable · v0.1* · Grab flags, manage fuel, and outrun the chase cars
- **[Galaga](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/galaga.html)** · *Playable · v0.1* · Break the formation, dodge fire, and rescue your ship
- **[Pooyan](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/pooyan.html)** · *Playable · v0.1* · Ride the elevator and keep the wolves off the cliff
- **[Scramble](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/scramble.html)** · *Playable · v0.1* · Fly a forced-scrolling cave on a shrinking fuel tank
- **[Congo Bongo](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/congo-bongo.html)** · *Playable · v0.1* · Climb the isometric jungle and dodge rolling coconuts
- **[Tutankham](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/tutankham.html)** · *Playable · v0.1* · Collect keys and treasures, then escape the sealed tomb
- **[Bosconian](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/bosconian.html)** · *Playable · v0.1* · Fly a wrapped sector, read the radar, and break the stations
- **[Mousetrap](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/mousetrap.html)** · *Playable · v0.1* · Raid the pantry and snap the gates shut on the cats
- **[Arabian](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/arabian.html)** · *Playable · v0.1* · Climb the palace, collect the lamps, and kick the falcons
- **[Venture](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/venture.html)** · *Playable · v0.1* · Raid the treasure rooms and survive the sealed doors
- **[Juno First](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/juno-first.html)** · *Playable · v0.1* · Fly six waves and warp out of the swarm
- **[Frenzy](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/frenzy.html)** · *Playable · v0.1* · Break the walls, shoot the robots, and escape
- **[Zaxxon](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/zaxxon.html)** · *Playable · v0.1* · Fly the fortress at three altitudes and reach the core
- **[Jungle Hunt](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/jungle-hunt.html)** · *Playable · v0.1* · Run, jump, and reach the rescue before time runs out
- **[Pepper II](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/pepper-ii.html)** · *Playable · v0.1* · Raid two floors, use the shafts, and clear the peppers
- **[Front Line](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/front-line.html)** · *Playable · v0.1* · Break the bunker with grenades and a borrowed tank
- **[Zoo Keeper](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/zoo-keeper.html)** · *Playable · v0.1* · Rescue the animals and lead the train to the gate
- **[Bagman](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/bagman.html)** · *Playable · v0.1* · Haul money bags up the mine while guards give chase
- **[Bank Panic](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/bank-panic.html)** · *Playable · v0.1* · Watch three doors and shoot only the bandits
- **[Circus Charlie](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/circus-charlie.html)** · *Playable · v0.1* · Time six fast circus acts with one button
- **[Roc'n Rope](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/rocn-rope.html)** · *Playable · v0.1* · Swing, release, and latch your way up the cliff
- **[Mikie](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/mikie.html)** · *Playable · v0.1* · Collect hearts, bump bullies, and reach the door
- **[Tapper](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/tapper.html)** · *Playable · v0.1* · Serve four lanes and refill at the left tap
- **[Popeye](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/popeye.html)** · *Playable · v0.1* · Catch items, grab spinach, and punch Bluto
- **[Timber](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/timber.html)** · *Playable · v0.1* · Alternate chops and fell three trees against the clock
- **[Donkey Kong Jr.](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/donkey-kong-jr.html)** · *Playable · v0.1* · Climb vines, collect keys, and reach the cage
- **[Food Fight](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/food-fight.html)** · *Playable · v0.1* · Throw food at chefs and grab the ice cream
- **[Domino Man](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/domino-man.html)** · *Playable · v0.1* · Lay every domino before the timer runs out
- **[Kangaroo](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/kangaroo.html)** · *Playable · v0.1* · Climb, punch monkeys, and protect the joey
- **[Lock 'n' Chase](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/lock-n-chase.html)** · *Playable · v0.1* · Collect coins and seal doors to trap the cops
- **[Elevator Action](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/elevator-action.html)** · *Playable · v0.1* · Ride lifts, collect documents, and shoot spies
- **[Anteater](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/anteater.html)** · *Playable · v0.1* · Eat every ant with a five-cell tongue
- **[Flicky](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/flicky.html)** · *Playable · v0.1* · Gather chicks, dodge cats, and reach the exit
- **[Donkey Kong](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/donkey-kong.html)** · *Playable · v0.1* · Climb girders, jump barrels, and rescue Pauline
- **[Space Panic](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/space-panic.html)** · *Playable · v0.1* · Dig holes, trap aliens, and fill the holes
- **[Blue Print](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/blue-print.html)** · *Playable · v0.1* · Find machine parts, assemble a bomb, and reach the exit
- **[The Pit](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/the-pit.html)** · *Playable · v0.1* · Dig down, gather treasure, and dodge loose boulders
- **[Swimmer](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/swimmer.html)** · *Playable · v0.1* · Swim upstream, collect fruit, and dodge river hazards
- **[Mario Bros.](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/mario-bros.html)** · *Playable · v0.1* · Bump enemies from below, then kick them out
- **[Frostbite](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/frostbite.html)** · *Playable · v0.1* · Hop across ice floes, collect ice blocks, and build an igloo
- **[Keystone Kapers](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/keystone-kapers.html)** · *Playable · v0.1* · Chase a robber through a department store and ride escalators
- **[Moon Patrol](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/moon-patrol.html)** · *Playable · v0.1* · Jump craters, shoot rocks, and survive checkpoints
- **[Amidar](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/amidar.html)** · *Playable · v0.1* · Paint a grid while dodging enemies and capturing squares
- **[Gyruss](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/gyruss.html)** · *Playable · v0.1* · Orbit a ring, shoot inward at spiraling enemies
- **[Carnival](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/carnival.html)** · *Playable · v0.1* · Shoot moving gallery targets with limited bullets
- **[Mr. Do!](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/mr-do.html)** · *Playable · v0.1* · Dig tunnels, gather cherries, and drop apples on bad guys
- **[Space Zap](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/space-zap.html)** · *Playable · v0.1* · Defend a core by firing along four cardinal lanes
- **[Pole Position](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/pole-position.html)** · *Playable · v0.1* · Steer through curves, dodge traffic, and beat the clock
- **[Bump 'n' Jump](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/bump-n-jump.html)** · *Playable · v0.1* · Jump barriers, crush rivals, and beat the scrolling road
- **[Loco-Motion](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/loco-motion.html)** · *Playable · v0.1* · Switch rail junctions and connect matching cars
- **[Phoenix](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/phoenix.html)** · *Playable · v0.1* · Clear bird waves, shield, and destroy the mothership
- **[Yars' Revenge](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/yars-revenge.html)** · *Playable · v0.1* · Charge shots, manage a draining shield, and break the core
- **[Nibbler](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/nibbler.html)** · *Playable · v0.1* · Grow a snake through maze walls and eat every pellet
- **[Moon Cresta](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/moon-cresta.html)** · *Playable · v0.1* · Dock ship stages to stack firepower and clear waves of moon bugs
- **[Kung-Fu Master](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/kung-fu-master.html)** · *Playable · v0.1* · Punch, kick, and jump through five floors of thugs to free the captive
- **[Crystal Castles](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/crystal-castles.html)** · *Playable · v0.1* · Collect every gem across isometric castle rooms and jump past patrols
- **[Gradius](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/gradius.html)** · *Playable · v0.1* · Collect capsules to choose power-ups, deploy option drones, and break a Big Core
- **[Ghosts 'n Goblins](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/ghosts-n-goblins.html)** · *Playable · v0.1* · Run, throw arcing lances, and survive two loops of graveyard monsters and a gate demon
- **[Warlords](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/warlords.html)** · *Playable · v0.1* · Spin a shield to deflect a fireball and break rival keeps
- **[River Raid](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/river-raid.html)** · *Playable · v0.1* · Fly a river, shoot bridges and convoys, and manage fuel
- **[Pitfall!](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/pitfall.html)** · *Playable · v0.1* · Swing on vines, jump logs and pits, and loot jungle screens against the clock
- **[Galaxian](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/galaxian.html)** · *Playable · v0.1* · Break alien formations, shoot flagship escorts, and dodge dive attacks
- **[Donkey Kong 3](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/donkey-kong-3.html)** · *Playable · v0.1* · Spray upward at bugs and push a swaying Donkey Kong out of the greenhouse
- **[Bomb Jack](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/bomb-jack.html)** · *Playable · v0.1* · Float across platforms, collect bombs in order, and chain them while dodging mummies
- **[Xevious](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/xevious.html)** · *Playable · v0.1* · Laser air enemies and bomb ground installations with a mid-screen reticle
- **[Make Trax](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/make-trax.html)** · *Playable · v0.1* · Roll paint over every maze corridor while dodging fish and an eraser cat
- **[Spelunker](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/spelunker.html)** · *Playable · v0.1* · Climb ladders, bomb cracked rocks and hazards, grab the key, and escape the cave
- **[Snow Bros.](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/snow-bros.html)** · *Playable · v0.1* · Freeze goblins into snowballs, roll them for chain points, and clear three icy slopes
- **[Rainbow Islands](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/rainbow-islands.html)** · *Playable · v0.1* · Build rainbow steps, drop them on storm imps, collect drops, and open the top gate
- **[Montezuma's Revenge](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/montezuma.html)** · *Playable · v0.1* · Clear three trap rooms with keys, gems, rolling skulls, and spikes
- **[Solomon's Key](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/solomon.html)** · *Playable · v0.1* · Conjure and erase rune blocks to climb temple rooms, grab keys, and open doors
- **[Balloon Fight](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/balloon-fight.html)** · *Playable · v0.1* · Thrust through the sky, pop rival balloons from above, and outlast the rising water
- **[Bubble Ghost](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/bubble-ghost.html)** · *Playable · v0.1* · Blow air puffs to guide a fragile bubble through castle hazards to the key and exit
- **[Ice Climber](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/ice-climber.html)** · *Playable · v0.1* · Climb snowy tiers, smash frozen vegetables with a hammer, and reach the summit igloo
- **[Wrecking Crew](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/wrecking-crew.html)** · *Playable · v0.1* · Climb ladders, smash every brick panel across three sites, and bash patrolling rivals
- **[Nuts & Milk](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/nuts-milk.html)** · *Playable · v0.1* · Run and jump through meadow and orchard stage to collect every milk bottle and fruit
- **[Hunchback](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/hunchback.html)** · *Playable · v0.1* · Auto-run castle ramparts, leap gaps and fireballs, and ring three bells to rescue the captive
- **[Oil's Well](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/oils-well.html)** · *Playable · v0.1* · Guide a drill on a retractable pipeline through tunnels, collect every oil pellet, and return to the rig
- **[The Fairyland Story](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/fairyland.html)** · *Playable · v0.1* · Turn monsters into cakes with a wand, push the cakes off ledges, and clear three castle rounds
- **[Antarctic Adventure](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/antarctic.html)** · *Playable · v0.1* · Guide a penguin across scrolling ice, jumping holes, dodging seals, and reaching each base before time runs out
- **[Adventures of Lolo](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/lolo.html)** · *Playable · v0.1* · Push emerald blocks, collect every heart to open the chest, and use magic shots to egg roaming monsters
- **[Chack'n Pop](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/chack.html)** · *Playable · v0.1* · Stretch to the ceiling, bounce timed bombs into caged hearts, knock out Monstas, and escape through the open gate
- **[Clu Clu Land](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/cluclu.html)** · *Playable · v0.1* · Swing Bubbles around turning posts, uncover hidden ingots, stun Unira with sound waves, and push them into walls or black holes
- **[H.E.R.O.](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/hero.html)** · *Playable · v0.1* · Fly a prop-pack through cave rooms, laser bricks and bats, blast ore with TNT, rescue miners, and return to the exit shaft
- **[Kaboom!](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/kaboom.html)** · *Playable · v0.1* · Slide three stacked buckets under the Mad Bomber's bombs, survive faster groups, and regain a bucket every 1,000 points
- **[Battle City](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/battle.html)** · *Playable · v0.1* · Drive a tank around brick, steel, water, and trees, collect power-ups, destroy enemy tanks, and defend the eagle base
- **[Tempest](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/tempest.html)** · *Playable · v0.1* · Orbit the rim of a neon vector tube, fire inward at Spikers, Flippers, and Pulsars, and spend one Superzapper per web across three warped webs
- **[Seaquest](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/seaquest.html)** · *Playable · v0.1* · Dive a submarine, torpedo sharks, enemy subs, and mines, rescue six divers at a time, and surface to deliver them before the oxygen runs out
- **[Chuckie Egg](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/chuckie-egg.html)** · *Playable · v0.1* · Climb ladders and ride the lift across three coops, collect twelve eggs, dodge the giant duck, and keep the mother hen from stealing eggs back to her nest
- **[Ms. Pac-Man](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/ms-pac-man.html)** · *Playable · v0.1* · Clear pellets across three courses, dodge four ghosts with distinct targeting, turn the tables with power pellets, and catch two moving bonus fruits
- **[Demon Attack](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/demon-attack.html)** · *Playable · v0.1* · Slide along an ice planet, shoot winged demons in shifting formations, handle splitting divers and telegraphed dives, and clear three waves
- **[Dodge 'Em](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/dodge-em.html)** · *Playable · v0.1* · Circle a four-lane square track collecting dots, switch lanes at the gaps, accelerate past rival cars racing the other way, and survive three turns
- **[Night Driver](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/night-driver.html)** · *Playable · v0.1* · Steer along a dark curved road marked by reflector posts, accelerate through bends, dodge oncoming traffic, and chase a score in a 60-second night run
- **[Omega Race](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/omega-race.html)** · *Playable · v0.1* · Rotate and thrust around a central block, bounce shots off the arena walls, clear three waves of droids, command ships, and mines, and chase a high score
- **[Stampede](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/stampede.html)** · *Playable · v0.1* · Switch between four prairie lanes, lasso white and golden calves, avoid black bulls, and keep strays from escaping in an endless best-score run
- **[Adventure](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/adventure.html)** · *Playable · v0.1* · Explore a tile maze, collect blue and red keys to open color gates, take the sword and golden chalice, avoid or slay three chasing dragons, and return home
- **[Video Pinball](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/video-pinball.html)** · *Playable · v0.1* · Launch a steel ball, flip with two rotating flippers, bounce off three bumpers, knock down four drop targets for a bonus, and chase a three-ball high score
- **[3-D Tic-Tac-Toe](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/3d-tic-tac-toe.html)** · *Playable · v0.1* · Play X against a simple AI on a 4x4x4 cube, building four-in-a-row lines across layers, rows, columns, and space diagonals while blocking threats
- **[Red Baron](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/red-baron.html)** · *Playable · v0.1* · Bank and climb in first-person view, line up biplanes and balloons in your crosshair, and score as much as possible in a 60-second sortie
- **[Gorf](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/gorf.html)** · *Playable · v0.1* · Fight through five fixed-shooter missions — Astro Battles, Laser Attack, Galaxians, Space Warp, and the Flag Ship — with two-shot fire, three lives, and a high score
- **[Reactor](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/reactor.html)** · *Playable · v0.1* · Move an attract/repel field cursor to steer a charged particle into five orbiting control rods, avoid a growing deadly core, and contain the reactor across three waves in 60 seconds
- **[Crazy Climber](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/crazy-climber.html)** · *Playable · v0.1* · Sidestep across four window columns, alternate left-hand and right-hand grabs to climb 16 floors, dodge falling pots and birds, and reach the roof
- **[Turtles](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/turtles.html)** · *Playable · v0.1* · Guide a mother turtle through a maze, carry up to four baby turtles at a time to the glowing exit, and dodge three chasing enemies to rescue all eight
- **[Fire](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/fire-game-and-watch.html)** · *Playable · v0.1* · Slide a rescue trampoline beneath people jumping from a burning building, catch them for points, and keep three lives alive as jumpers fall faster
- **[Octopus](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/octopus-game-and-watch.html)** · *Playable · v0.1* · Dive to a sunken chest for pearls, dodge three sweeping octopus tentacles, carry up to three back to the surface, and chase a high score with three lives
- **[Manhole](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/manhole-game-and-watch.html)** · *Playable · v0.1* · Slide a manhole cover between four walkway gaps, cover each one before a walker steps in, and keep three lives alive as walkers speed up
- **[Home Run](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/home-run.html)** · *Playable · v0.1* · Read incoming pitches, time your swing for singles, doubles, triples, and home runs, work the count for walks, and score as many runs as you can before three outs
- **[Miniature Golf](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/miniature-golf.html)** · *Playable · v0.1* · Aim and charge putts around walls on nine top-down holes, sink the ball for birdies and pars, and finish the round in as few strokes as possible
- **[Circus Atari](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/circus-atari.html)** · *Playable · v0.1* · Slide a seesaw under the falling clown, aim the bounce into rows of drifting balloons, and clear waves as the plank shrinks and balloons speed up
- **[Gun Fight](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/gun-fight.html)** · *Playable · v0.1* · Circle a rival gunslinger around cactus and crate cover, lead your shots, dodge return fire, and win a first-to-five-point western duel
- **[Speed Race](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/speed-race.html)** · *Playable · v0.1* · Steer up a scrolling highway, weave through traffic with gas and brake, survive crashes, and chase a distance record
- **[Skiing](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/skiing.html)** · *Playable · v0.1* · Carve through sixteen alternating slalom gates down a scrolling slope, tuck for speed and brake for control before the clock runs out
- **[Ice Hockey](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/ice-hockey.html)** · *Playable · v0.1* · Skate a lone skater against a rival on a scrolling rink, steal the puck, angle shots past the goalie and defend your own net in a 40-second match
- **[Karate Champ](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/karate-champ.html)** · *Playable · v0.1* · Read the rival high or low guard, step in and out of range, and land timed high or low punches and kicks in a best-of-three point bout
- **[Mystery House](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/mystery-house.html)** · *Playable · v0.1* · Explore a locked Victorian mansion room by room with two-word commands or quick picks, search furniture, collect items and unmask the killer before 40 turns run out
- **[Hangman](https://youkaighost.github.io/Wild-lightweight-mini-game-creation/hangman.html)** · *Playable · v0.1* · Guess hidden words letter by letter before the gallows drawing is complete, using category hints and six allowed misses to keep a run going

</details>

A game stays in the queue until it is playable, not until it is perfect.

## Feedback and fixes

Playtest feedback and the changes that came from it live in the feedback log. The latest entry explains why empty Chess ranks collapsed into rectangles, and the CSS fix that keeps all 64 squares equal.

- [Feedback and fixes (English)](FEEDBACK.md)
- [反馈与修改（中文）](FEEDBACK.zh-CN.md)

## Tiny design rules

- **One mechanic.** Each prototype explores a single verb: move, dodge, collect, or bounce.
- **The first ten seconds.** A player should be able to move, understand the goal, and fail once within ten seconds.
- **Input is design.** Buffering the next turn and forgiving a near miss matter more than extra levels.
- **Finish small.** A prototype that ends is worth more than a masterpiece that never ships.
- **Write down the failure.** A two-line note after playtesting is worth more than a week of guessing.

## Beginner promise

The code is meant to be read. The current demos have no framework to learn first, no package manager, and no hidden build pipeline. Future prototypes can use an engine; each game's README should say how to run it. If something is confusing, open an issue and I will try to make it clearer. If you are also starting out, fork it, break it, and build a smaller version.

## License

MIT. Take what is useful.
