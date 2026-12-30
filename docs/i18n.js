(function () {
  const STORAGE_KEY = 'wlmg-lang';
  const SUPPORTED = ['en', 'zh'];

  const translations = {
    en: {"meta.title":"Wild Lightweight Mini-Game Creation","meta.description":"A beginner's engine-agnostic workshop for lightweight mini-games and classic recreation attempts, including tiny Snake, Pong, Memory, Breakout, Xiangqi, Chess, Minesweeper, 2048, Tetris, Connect Four, Pool, Go, Gomoku, Jump Jump, Dino Run, Pac-Man, Space Invaders, Sokoban, Sudoku, Cut the Rope, Mastermind, Asteroids, Q*bert, Pipe Dream, Lemonade Stand, Frogger, Lode Runner, Marble Madness, Bomberman, Lunar Lander, Hunt the Wumpus, 15-puzzle, Othello, Dr. Mario, Boulder Dash, Dots and Boxes, Missile Command, Checkers, Joust, Chip's Challenge, Nim, Battleship, Centipede, Klondike solitaire, Excitebike, Lights Out, Tic-tac-toe, Game of Life, SameGame, Duck Hunt, Tank, Track & Field, Mahjong solitaire, Punch-Out!!, and Choplifter demos.","skip":"Skip to content","nav.games":"Games","nav.log":"Recreation log","nav.notes":"Design notes","nav.assets":"Assets","nav.about":"About","common.moves":"Moves","common.undo":"Undo","common.noMoves":"No moves yet.","common.historyLabel":"Move history","lang.switchToChinese":"Switch to Chinese","lang.switchToEnglish":"Switch to English","game.kicker":"Recreation 01","game.title":"Snake, but tiny","game.lead":"Arrow keys / WASD to steer. Space to pause. The canvas is the whole game.","game.overlayTitle":"SNAKE","game.ready":"Press Start or an arrow key.","game.caption":"A 20 × 20 grid, three starting segments, and no mercy at the walls.","game.score":"Score","game.best":"Best","game.start":"Start","game.pause":"Pause","game.resume":"Resume","game.restart":"Restart","game.controls":"Keyboard: arrows / WASD · Space: pause · R: restart","game.touch":"Touch: use the pad below","game.note":"The best score is stored only in your browser.","game.up":"Up","game.down":"Down","game.left":"Left","game.right":"Right","game.boardLabel":"Snake game board","game.touchLabel":"Touch controls","game.paused":"Paused.","game.over":"Game over. Press Start to try again.","game.newBest":"New best!","game.newBestOver":"New best! Press Start for another run.","game.nextPong":"Next: Pong, but fair →","footer.note":"This site is built with plain HTML, CSS, and JavaScript. No trackers, no build step. The games can use anything.","footer.repo":"Source on GitHub","footer.games":"All games","footer.assets":"Assets guide","footer.license":"MIT licensed. Take what is useful."},
    zh: {"meta.title":"野生轻量小游戏制作","meta.description":"一个新手用来练习轻量小游戏和经典复刻的公开工坊，不限语言，不限引擎，包含贪吃蛇、乒乓、记忆翻牌、打砖块、中国象棋、国际象棋、扫雷、2048、俄罗斯方块、四子棋、台球、围棋、五子棋、跳一跳、小恐龙、吃豆人、太空侵略者、推箱子、数独、割绳子、珠玑妙算、小行星、Q*bert、管道梦、柠檬水摊、青蛙过河、淘金者、疯狂弹珠、炸弹人、登月舱、寻找 Wumpus、十五数码、黑白棋、马里奥医生、滚石、点格棋、导弹指挥官、西洋跳棋、骑士对决、芯片挑战、尼姆游戏、海战棋、蜈蚣、纸牌接龙、越野摩托、关灯游戏、井字棋、生命游戏、同色消除、打鸭子、坦克、田径、麻将接龙、拳无虚发和救援直升机小 demo。","skip":"跳到正文","nav.games":"游戏","nav.log":"复刻记录","nav.notes":"设计笔记","nav.assets":"资源","nav.about":"关于","common.moves":"棋谱","common.undo":"悔棋","common.noMoves":"还没有走子。","common.historyLabel":"着法记录","lang.switchToChinese":"切换到中文","lang.switchToEnglish":"Switch to English","game.kicker":"复刻 01","game.title":"贪吃蛇，小号版","game.lead":"方向键 / WASD 控制方向，空格暂停。整个游戏就是一块画布。","game.overlayTitle":"贪吃蛇","game.ready":"按开始，或按方向键。","game.caption":"20 × 20 的网格，初始三节，撞墙没有商量。","game.score":"得分","game.best":"最高","game.start":"开始","game.pause":"暂停","game.resume":"继续","game.restart":"重开","game.controls":"键盘：方向键 / WASD · 空格：暂停 · R：重开","game.touch":"触屏：使用下方方向键","game.note":"最高分只保存在你的浏览器里。","game.up":"上","game.down":"下","game.left":"左","game.right":"右","game.boardLabel":"贪吃蛇游戏棋盘","game.touchLabel":"触屏方向键","game.paused":"已暂停。","game.over":"游戏结束。按开始再来一局。","game.newBest":"新纪录！","game.newBestOver":"新纪录！按开始再来一局。","game.nextPong":"下一个：乒乓，公平版 →","footer.note":"本站用原生 HTML、CSS 和 JavaScript 构建。没有追踪器，没有构建步骤。游戏本身可以用任何技术。","footer.repo":"GitHub 源码","footer.games":"全部游戏","footer.assets":"资源说明","footer.license":"MIT 许可。拿走有用的部分。"}
  };

  function readStoredLang() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (SUPPORTED.includes(stored)) {
        return stored;
      }
    } catch (error) {
      // localStorage can be unavailable in private mode; fall back to English.
    }
    return 'en';
  }

  let current = readStoredLang();

  function t(key) {
    const table = translations[current] || translations.en;
    return table[key] || translations.en[key] || key;
  }

  function apply() {
    document.querySelectorAll('[data-i18n]').forEach((element) => {
      element.textContent = t(element.dataset.i18n);
    });

    document.querySelectorAll('[data-i18n-aria-label]').forEach((element) => {
      element.setAttribute('aria-label', t(element.dataset.i18nAriaLabel));
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach((element) => {
      element.setAttribute('placeholder', t(element.dataset.i18nPlaceholder));
    });

    const root = document.documentElement;
    const titleKey = root.dataset.titleKey || 'meta.title';
    const descriptionKey = root.dataset.descriptionKey || 'meta.description';

    const description = document.querySelector('meta[name="description"]');
    if (description) {
      description.setAttribute('content', t(descriptionKey));
    }

    document.title = t(titleKey);
    root.lang = current === 'zh' ? 'zh-CN' : 'en';

    const button = document.getElementById('lang-toggle');
    if (button) {
      button.textContent = current === 'zh' ? 'EN' : '中文';
      button.setAttribute('aria-label', t(current === 'zh' ? 'lang.switchToEnglish' : 'lang.switchToChinese'));
    }

    const guideUrl = current === 'zh'
      ? 'https://github.com/YouKaiGhost/Wild-lightweight-mini-game-creation/blob/main/assets/README.zh-CN.md'
      : 'https://github.com/YouKaiGhost/Wild-lightweight-mini-game-creation/blob/main/assets/README.md';
    ['assets-guide-link', 'footer-assets-link'].forEach((id) => {
      const link = document.getElementById(id);
      if (link) {
        link.href = guideUrl;
      }
    });

    document.dispatchEvent(new CustomEvent('languagechange', { detail: { lang: current } }));
  }

  function setLang(lang) {
    if (!SUPPORTED.includes(lang) || lang === current) {
      return;
    }
    current = lang;
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch (error) {
      // The page still switches; only persistence is unavailable.
    }
    apply();
  }

  function toggle() {
    setLang(current === 'zh' ? 'en' : 'zh');
  }

  let initialized = false;

  function add(bundle) {
    if (!bundle) return;
    for (const lang of SUPPORTED) {
      if (bundle[lang] && typeof bundle[lang] === 'object') {
        Object.assign(translations[lang], bundle[lang]);
      }
    }
    if (initialized) apply();
  }

  window.I18N = {
    t,
    setLang,
    toggle,
    apply,
    add,
    get lang() {
      return current;
    }
  };

  function init() {
    const button = document.getElementById('lang-toggle');
    if (button) {
      button.addEventListener('click', toggle);
    }
    initialized = true;
    apply();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
