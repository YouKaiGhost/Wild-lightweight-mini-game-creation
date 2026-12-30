# 关灯游戏，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/lights-out-core.js`](../../docs/lights-out-core.js)、[`docs/lights-out.js`](../../docs/lights-out.js) 和 [`docs/lights-out.html`](../../docs/lights-out.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/lights-out.html`](../../docs/lights-out.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/lights-out.html
  ```

- **操作：** 点击或轻触一个格子，会翻转它和上下左右四个邻居。R 生成新谜题。“重来”按钮会恢复开局棋盘并把步数归零。
- **规则：** 每局是 5×5 的亮灯/暗灯棋盘。按一个格子会翻转它自己以及正上、正下、正左、正右的格子。把所有灯都关掉就获胜。棋盘从全灭开始，随机按若干次生成，所以一定有解。
- **计分：** 成绩就是关掉全部灯所用的步数。最少步数保存在 `localStorage` 的 `wlmg-lights-out-best` 键下。
- **v0.1 不做：** 提示、最优解算器、更大的棋盘、每日谜题和操作历史。
- **资源与署名：** 没有使用任何商业版本的资源。关灯游戏是经典的翻转谜题；这里的格子、光晕和控件全部用 HTML 和 CSS 绘制。
- **我学到了什么：** 翻转操作是自逆的，所以撤销不需要额外状态，重来也只需要复制初始棋盘。从已解决的棋盘开始随机按若干次来生成谜题，不用求解器也能保证有解。
- **调参：** 棋盘大小、最少亮灯数、打乱步数和翻转规则在 `docs/lights-out-core.js`；格子按钮、光晕状态、步数、最佳成绩、重来和浮层在 `docs/lights-out.js`。
