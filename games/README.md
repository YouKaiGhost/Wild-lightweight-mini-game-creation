# Games

One folder per game. Any language, any engine.

The current playable demos are the Snake, Pong, Memory, Breakout, Xiangqi, Chess, Minesweeper, 2048, Tetris, Connect Four, Pool, Go, Gomoku, Jump Jump, Dino Run, Pac-Man, Space Invaders, Sokoban, Sudoku, Cut the Rope, Mastermind, Asteroids, Q*bert, Pipe Dream, Lemonade Stand, Frogger, Lode Runner, Marble Madness, Bomberman, Lunar Lander, Hunt the Wumpus, 15-puzzle, Othello, Dr. Mario, Boulder Dash, Dots and Boxes, Missile Command, Checkers, Joust, Chip's Challenge, Nim, Battleship, Centipede, Klondike solitaire, Excitebike, Lights Out, Tic-tac-toe, Game of Life, SameGame, Duck Hunt, Tank, Track & Field, Mahjong solitaire, Punch-Out!!, Choplifter, Hammurabi, Klax, Spy Hunter, Spacewar!, Bubble Bobble, Arkanoid, Columns, Robotron 2084, Puzzle Bobble, Oregon Trail, Puyo Puyo, Zork, Rogue, Dig Dug, Tron, Paperboy, BurgerTime, Defender, Mappy, Pengo, Rampage, Berzerk, Star Castle, Solar Fox, Qix, Lady Bug, Time Pilot, Wizard of Wor, Sinistar, Rally-X, Galaga, Pooyan, Scramble, Congo Bongo, Tutankham, Bosconian, Mousetrap, Arabian, Venture, Juno First, Frenzy, Zaxxon, Jungle Hunt, Pepper II, Front Line, Zoo Keeper, Bagman, Bank Panic, Circus Charlie, Roc'n Rope, Mikie, Tapper, Popeye, Timber, Donkey Kong Jr., Food Fight, Domino Man, Kangaroo, Lock 'n' Chase, Elevator Action, Anteater, Flicky, Donkey Kong, Space Panic, Blue Print, The Pit, Swimmer, Mario Bros., Frostbite, Keystone Kapers, Moon Patrol, Amidar, Gyruss, Carnival, Mr. Do!, Space Zap, Pole Position, Bump 'n' Jump, Loco-Motion, Phoenix, Yars' Revenge, Nibbler, Moon Cresta, Kung-Fu Master, Crystal Castles, Gradius, Ghosts 'n Goblins, Warlords, River Raid, Pitfall!, Galaxian, Donkey Kong 3, Bomb Jack, Xevious, Make Trax, Spelunker, Snow Bros., Rainbow Islands, Montezuma's Revenge, Solomon's Key, Balloon Fight, Bubble Ghost, Ice Climber, Wrecking Crew, Nuts & Milk, Hunchback, Oil's Well, The Fairyland Story, Antarctic Adventure, Adventures of Lolo, Chack'n Pop, Clu Clu Land, H.E.R.O., Kaboom!, Battle City, Tempest, Seaquest, Chuckie Egg, Ms. Pac-Man, Demon Attack, Dodge 'Em, Night Driver, Omega Race, Stampede, Adventure, Video Pinball, 3-D Tic-Tac-Toe, Red Baron, Gorf, Reactor, Crazy Climber, Turtles, Fire, Octopus, Manhole, Home Run, Miniature Golf, Circus Atari, Gun Fight, Speed Race, Skiing, Ice Hockey, Karate Champ, Mystery House, and Hangman recreations in [`docs/`](../docs/) because they also serve as the bilingual showcase site. That is an example, not a rule. A future prototype can be a Godot project, a Unity scene, a Pygame script, a LÖVE cartridge, a Raylib executable, a terminal game, or something stranger.

Looking for a next idea? See the [classic mini-game shortlist](../CLASSIC-GAMES.md).

## Suggested layout

```text
games/
└── my-game/
    ├── README.md          # what it is, how to run it, controls, credits
    ├── src/               # source code, if the engine does not dictate a layout
    ├── project.godot      # or *.unity, *.uproject, main.py, ...
    └── assets/            # game-specific assets only
```

If several games share an asset, put it in the top-level [`assets/`](../assets/) folder instead.

## Game README template

```markdown
# Game name

- **Status:** prototype / playable / paused
- **Language:**
- **Engine / runtime:** version, if any
- **How to run:**
- **Controls:**
- **Assets and credits:**
- **What I learned:**
```

## Rules

- **One game per folder.** Keep the entry point obvious.
- **Document the toolchain.** Say which language/engine and version, so someone else can run it.
- **Explain how to run it.** A command, an editor version, or a build step. No assumed setup.
- **Keep generated output out of Git.** Use releases or a download link for large builds.
- **Credit assets.** Shared assets go in `../assets/`; add third-party credits to [`../assets/CREDITS.md`](../assets/CREDITS.md) or the game README.
- **Finish small.** The goal is a playable one-screen prototype, not a production pipeline.

No language or engine is required. The only requirement is that the game can be run and understood by someone else.
