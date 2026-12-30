# 同色消除，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/samegame-core.js`](../../docs/samegame-core.js)、[`docs/samegame.js`](../../docs/samegame.js) 和 [`docs/samegame.html`](../../docs/samegame.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/samegame.html`](../../docs/samegame.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/samegame.html
  ```

- **操作：** 点击或轻触一组两个以上相连的同色块来消除。R 新开一局。用键盘聚焦一个方块时，会高亮它所在的组，回车即可消除。空格子不可点击。
- **规则：** 棋盘是 10×8 的五色方块。同色且上下左右相连的方块算一组。消除一组后，上方的方块会下落，随后非空列会向左合并。没有两个以上的组，或者棋盘清空时，游戏结束。
- **计分：** 一组 `n` 个方块得 `n × (n - 1)` 分，所以两块得 2 分，十块得 90 分。清空整个棋盘额外加 1000 分。最高分保存在 `localStorage` 的 `wlmg-samegame-best` 键下。
- **v0.1 不做：** 撤销、提示、自定义棋盘大小、重排、色盲图案、音效和在线分数。
- **资源与署名：** 没有外部资源。同色消除是经典的颜色消除谜题；这里的方块、颜色和棋盘全部用 DOM 和 CSS 绘制。
- **我学到了什么：** 一次回合是三个独立操作——找到连通块、在每列内应用重力、再把空列向左合并。把步骤拆开之后，每次点击后的棋盘都很容易推理。
- **调参：** 棋盘大小、颜色数量、生成检查、组计分、清空奖励、重力和列合并在 `docs/samegame-core.js`；方块 DOM、悬停组、状态、提示、最高分和浮层在 `docs/samegame.js`。
