# 机器人 2084，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/robotron-core.js`](../../docs/robotron-core.js)、[`docs/robotron.js`](../../docs/robotron.js) 和 [`docs/robotron.html`](../../docs/robotron.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/robotron.html`](../../docs/robotron.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/robotron.html
  ```

- **操作：** WASD 或左摇杆移动。方向键或右摇杆瞄准并开火。R 新开一局。触屏时一只拇指用 Move 摇杆，另一只拇指用 Fire 摇杆。
- **规则：** 在一个竞技场里撑过一波波机器人。移动和瞄准是独立的。碰到人质可以救出他们，得 250 分；机器人碰到人质则会抓走他们。被敌人碰到会损失三条命中的一条，并重置当前波次。清空所有机器人会获得波次奖励，并生成更大、更快的一波。
- **计分：** 机器人值 100–300 分，救出人质 250 分，清空波次另有奖励。最佳最终得分保存在 `localStorage` 的 `wlmg-robotron-best` 键下。
- **v0.1 不做：** 敌方子弹、更多机器人类型、全家救援奖励、双人合作、音效和在线分数。
- **资源与署名：** 没有外部资源。竞技场网格、飞行员、机器人、人质、子弹和粒子全部用 canvas 绘制。这是对双摇杆竞技场的一个原创小解释。
- **我学到了什么：** 把移动和瞄准拆成两个向量，整个手感就变了：后退和攻击可以同时发生。人质则把可选分数变成了倒计时，因为机器人每一秒都可能抓走一个。
- **调参：** 竞技场大小、玩家速度、射速、子弹速度、生命、无敌时间、敌人数量/速度/生命、人质数量和计分在 `docs/robotron-core.js`；canvas 绘制、状态栏、触屏摇杆、特效、最佳成绩和浮层在 `docs/robotron.js`。
