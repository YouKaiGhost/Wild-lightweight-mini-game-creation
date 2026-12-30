# 推箱子，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/sokoban-core.js`](../../docs/sokoban-core.js)、[`docs/sokoban.js`](../../docs/sokoban.js) 和 [`docs/sokoban.html`](../../docs/sokoban.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/sokoban.html`](../../docs/sokoban.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/sokoban.html
  ```

- **操作：** 方向键或 WASD 移动和推动。U 撤销上一步。R 重置当前关卡。[ / ] 切换关卡。触屏使用下方方向键，或在棋盘上滑动。
- **规则：** 把每个箱子推上目标点。一次只能推一个箱子，不能推进墙或另一个箱子。走路算一步，推动箱子同时算一次推动。
- **关卡：** 七个手工关卡。每关最佳步数保存在 `localStorage` 的 `wlmg-sokoban-best` 键下。
- **v0.1 不做：** 关卡编辑器、生成关卡、死局提示、走法回放、音效和在线排行榜。
- **资源与署名：** 无。棋盘、墙、目标点、箱子和玩家全部用 CSS 图形绘制。
- **我学到了什么：** 在这么小的棋盘上，每步之前做整盘快照很便宜，撤销也因此完全精确。把墙、目标、箱子和玩家分开保存，也让渲染更简单：一个格子只是状态的组合，而不是每次推动后要重写的字符。
- **调参：** 关卡地图、推动规则、快照、撤销、重置和胜利判定在 `docs/sokoban-core.js`；棋盘渲染、关卡切换、最佳步数、输入和浮层在 `docs/sokoban.js`。
