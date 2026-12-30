# 海战棋，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/battleship-core.js`](../../docs/battleship-core.js)、[`docs/battleship.js`](../../docs/battleship.js) 和 [`docs/battleship.html`](../../docs/battleship.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/battleship.html`](../../docs/battleship.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/battleship.html
  ```

- **操作：** 放置阶段：点自己的棋盘放船，用旋转按钮改变方向，或者用随机布置填满剩余船只。准备好后开始战斗。战斗阶段：点敌方海域开火。R 新开一局。触屏点格子和按钮。
- **规则：** 双方各在 8×8 棋盘上拥有四艘船：航母（4 格）、战列舰（3 格）、巡洋舰（3 格）、驱逐舰（2 格）。船不能重叠或越界。双方轮流开火。命中显示红色，未命中显示圆点。在 AI 击沉你的舰队之前击沉所有敌舰。
- **AI：** 没有线索时随机选择未知格子。命中后把上下左右加入目标队列；一旦某艘船被击沉，就从队列里移除它的格子。
- **计分：** 获胜得 100 分，加上每格存活的己方船体 10 分；每次命中 10 分。失败只计算命中分。最高分保存在 `localStorage` 的 `wlmg-battleship-best` 键下。
- **v0.1 不做：** 拖动已放置的船、齐射规则、飞机、声呐、难度选择、音效和在线对战。
- **资源与署名：** 没有使用原版游戏的资源。海战棋是传统纸笔游戏，有许多商业版本；这里的棋盘、船、命中和未命中全部用 HTML 和 CSS 绘制。
- **我学到了什么：** 放置只是在同一张开火棋盘上做边界和占位检查。AI 之所以可读，是因为它只有两个模式：随机搜索和四邻目标队列。
- **调参：** 棋盘大小、舰队尺寸、放置检查、回合流程、AI 目标和计分在 `docs/battleship-core.js`；DOM 棋盘、放置预览、按钮、最高分、提示和浮层在 `docs/battleship.js`。
