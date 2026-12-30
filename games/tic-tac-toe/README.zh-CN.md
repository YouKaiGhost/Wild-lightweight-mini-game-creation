# 井字棋，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/tic-tac-toe-core.js`](../../docs/tic-tac-toe-core.js)、[`docs/tic-tac-toe.js`](../../docs/tic-tac-toe.js) 和 [`docs/tic-tac-toe.html`](../../docs/tic-tac-toe.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/tic-tac-toe.html`](../../docs/tic-tac-toe.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/tic-tac-toe.html
  ```

- **操作：** 点击或轻触空格放下 X。O 会自动应手。浮层里的“下一局”和侧栏的“新一局”都会重开棋盘，R 也可以新开一局。“重置战绩”会清空保存的胜负记录。
- **规则：** 你是 X，先手；AI 是 O。横、竖或斜线连成三个棋子获胜。棋盘填满且无人连线算和棋。
- **AI：** O 使用带记忆的 minimax，会搜索整棵博弈树，所以不会输。如果你也走完美，结果一定是和棋；只有人类失误时才会出现胜利。
- **计分：** 没有分数。侧栏记录你作为 X 对 AI 的胜、和、负场数。记录保存在 `localStorage` 的 `wlmg-tictactoe-record` 键下。
- **v0.1 不做：** 难度选择、双人模式、更大的棋盘、提示、撤销和在线对战。
- **资源与署名：** 没有使用任何商业版本的资源。井字棋是传统纸笔游戏；这里的棋盘、棋子和浮层全部用 DOM 和 CSS 绘制。
- **我学到了什么：** minimax 的记忆键必须能无歧义地表示棋盘，否则不同的空格位置会共用同一条记录。另一个教训是：完美玩家不是追求赢，而是拒绝输，所以人类最好的结果就是和棋。
- **调参：** 棋盘大小、获胜线、落子顺序、minimax 和回合流程在 `docs/tic-tac-toe-core.js`；DOM 棋盘、AI 延迟、战绩、状态和浮层在 `docs/tic-tac-toe.js`。
