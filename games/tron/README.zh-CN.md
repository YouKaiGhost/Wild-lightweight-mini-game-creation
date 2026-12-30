# Tron，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/tron-core.js`](../../docs/tron-core.js)、[`docs/tron.js`](../../docs/tron.js) 和 [`docs/tron.html`](../../docs/tron.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/tron.html`](../../docs/tron.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/tron.html
  ```

- **操作：** 用方向键、WASD 或方向按钮转动你的光轮。不能掉头。R 新开一场比赛。触屏时点方向键转向。
- **规则：** 两辆光轮会一直前进，并在身后留下墙。撞到竞技场边界、自己的轨迹或 AI 的轨迹就会输掉本局。先赢两局者获胜。两辆光轮同时撞毁则本局平局。
- **计分：** 每赢一局加 500 分；赢下整场比赛再加 1500 分。最佳最终得分保存在 `localStorage` 的 `wlmg-tron-best` 键下。
- **v0.1 不做：** 原版电影授权、多个 AI 对手、加速、场地障碍、回放、音效和在线分数。
- **资源与署名：** 没有外部资源。竞技场、网格、霓虹轨迹、光轮、碰撞粒子和横幅全部用 canvas 绘制。这是对光轮对决的一个原创小解释。
- **我学到了什么：** 轨迹是一堵会移动的墙，所以空间是双方一起写出来的边界。AI 也需要数一数前方还有多少空地，而不只是挑下一格安全的格子，否则太容易被关死。
- **调参：** 棋盘大小、目标局数、速度、开局延迟、AI 失误率和计分在 `docs/tron-core.js`；canvas 绘制、状态栏、方向键、记录、特效、最佳成绩和结果卡在 `docs/tron.js`。
