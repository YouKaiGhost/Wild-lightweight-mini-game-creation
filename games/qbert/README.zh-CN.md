# Q*bert，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/qbert-core.js`](../../docs/qbert-core.js)、[`docs/qbert.js`](../../docs/qbert.js) 和 [`docs/qbert.html`](../../docs/qbert.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/qbert.html`](../../docs/qbert.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/qbert.html
  ```

- **操作：** W / E 向左上 / 右上跳。A / D 向左下 / 右下跳。P 暂停/继续。R 新开一局。触屏使用菱形方向键。
- **规则：** 三个轮次，每轮翻遍金字塔上的 28 块砖。玩家从塔顶开始斜向跳跃，无效方向会被忽略。紫色敌人每次向下移动一行。碰到它会掉一条命，并重置双方位置，但已经翻过的砖会保留。共三条命。完成三轮即通关。
- **计分：** 第一次翻一块砖得 10 分。完成一轮额外获得 100 × 轮次的奖励。最高分保存在 `localStorage` 的 `wlmg-qbert-best` 键下。
- **v0.1 不做：** 多种敌人、从塔边掉下去、飞盘、关卡编辑器、音效和在线排行榜。
- **资源与署名：** 没有使用原版游戏的资源。灵感来自 Gottlieb 的 Q*bert；这里的金字塔、角色和背景全部用 canvas 绘制。
- **我学到了什么：** 移动模型仍然是一张很小的行列网格，等距视图只是投影。胜利条件可以是一组逐格标记，而不是分数计数器，这样关卡状态一眼就能读懂。
- **调参：** 金字塔行数、轮次、生命、移动、敌人节奏、砖块计分、碰撞和轮次推进在 `docs/qbert-core.js`；绘制、键盘和触屏输入、暂停、最高分、状态栏和浮层在 `docs/qbert.js`。
