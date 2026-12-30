# 黑白棋，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/othello-core.js`](../../docs/othello-core.js)、[`docs/othello.js`](../../docs/othello.js) 和 [`docs/othello.html`](../../docs/othello.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/othello.html`](../../docs/othello.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/othello.html
  ```

- **操作：** 点击或轻触发光的格子放置黑棋。你是黑棋，先手。AI 会立刻回应。R 新开一局。
- **规则：** 新黑棋和另一枚黑棋之间夹住至少一条白棋时，这一步才合法。被夹住的白棋全部翻转。如果一方没有合法落点，就跳过该回合；双方都无路可走时游戏结束。棋子多的一方获胜。
- **AI：** 白棋使用加权一步启发式：角好、角旁边危险、翻转有用、给玩家太多回应机会不好。它不会搜索超过一步。
- **计分：** 结束时黑棋数量就是你的分数。最高分保存在 `localStorage` 的 `wlmg-othello-best` 键下。
- **v0.1 不做：** 难度选择、更深搜索、悔棋、棋谱、动画和在线排行榜。
- **资源与署名：** 没有使用原版游戏的资源。棋盘、棋子、标记和坐标全部用 canvas 绘制。Othello 是权利人的商标；这里是一个无关联的小型复刻。
- **我学到了什么：** 合法落点和翻转其实是同一次八方向扫描。这个函数写好后，AI 只是在合法列表上做打分。跳过回合是让回合循环完整的关键：没有棋可走并不等于游戏结束。
- **调参：** 棋盘大小、权重、AI 打分、跳过处理和胜负逻辑在 `docs/othello-core.js`；canvas 绘制、指针输入、状态栏、最高分和结束浮层在 `docs/othello.js`。
