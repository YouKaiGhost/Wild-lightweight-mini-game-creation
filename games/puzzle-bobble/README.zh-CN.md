# 泡泡龙益智，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/puzzle-bobble-core.js`](../../docs/puzzle-bobble-core.js)、[`docs/puzzle-bobble.js`](../../docs/puzzle-bobble.js) 和 [`docs/puzzle-bobble.html`](../../docs/puzzle-bobble.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/puzzle-bobble.html`](../../docs/puzzle-bobble.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/puzzle-bobble.html
  ```

- **操作：** 在球场上拖动瞄准，或用左右方向键 / A/D 微调。空格或回车发射。R 新开一局。触屏时拖动瞄准，再按 Shoot。
- **规则：** 把当前泡泡射进六边形泡泡墙。泡泡会撞左右墙反弹。三颗以上同色泡泡连在一起会消除；失去与天花板连接的泡泡会掉落，额外得分。每完成 7 次发射，顶部会增加一行，把泡泡墙往下推。泡泡碰到下方危险线时，本局结束。
- **计分：** 消除组和掉落泡泡都会加分；面板会显示当前和下一个泡泡。最佳最终得分保存在 `localStorage` 的 `wlmg-puzzle-bobble-best` 键下。
- **v0.1 不做：** 双人对战、特殊泡泡、天花板机关、更多颜色、音效和在线分数。
- **资源与署名：** 没有外部资源。棋盘、泡泡、发射器、瞄准线、危险线、粒子和横幅全部用 canvas 绘制。这是对泡泡射击循环的一个原创小解释。
- **我学到了什么：** 瞄准是一份小小的反弹计划，而天花板下降让每次失手都变成一点压力。消除一组只是价值的一半，被它带得失去支撑的泡泡是另一半。
- **调参：** 棋盘大小、颜色数量、泡泡半径、发射速度、天花板间隔、计分和初始行数在 `docs/puzzle-bobble-core.js`；canvas 绘制、状态栏、触屏控制、特效、最佳成绩和浮层在 `docs/puzzle-bobble.js`。
