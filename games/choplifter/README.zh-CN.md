# 救援直升机，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/choplifter-core.js`](../../docs/choplifter-core.js)、[`docs/choplifter.js`](../../docs/choplifter.js) 和 [`docs/choplifter.html`](../../docs/choplifter.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/choplifter.html`](../../docs/choplifter.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/choplifter.html
  ```

- **操作：** 方向键或 WASD 飞行。触屏按住方向键。碰到地面会自动降落。R 新开一局任务。
- **规则：** 救回全部 8 名人质。降落在人质群附近的地面可以接上最多 4 人，再降落到左侧基地停机坪放下他们。直升机有 100 点生命；离开基地后坦克会发射瞄准的炮弹。每次中弹损失 18 点生命。生命归零任务失败。
- **计分：** 成绩是救援时间。最快的一次完整救援保存在 `localStorage` 的 `wlmg-choplifter-best` 键下。
- **v0.1 不做：** 多关卡、跟随的人质、燃料、可摧毁坦克、更多敌人、音效和在线分数。
- **资源与署名：** 没有外部资源。天空、山丘、基地、人质、坦克、直升机、炮弹和尘土全部用 canvas 绘制。这是对救援循环的一个原创小解释。
- **我学到了什么：** 飞行只是移动；直升机在人质群或基地附近触地时，游戏才切换状态。一次载四个人，把八个人质变成两趟，这个容量让基地、人质群和炮火变成一个小小的路线规划问题。
- **调参：** 世界大小、地面高度、容量、人质数量、加速度、阻力、坦克射程、炮弹速度、伤害和救援半径在 `docs/choplifter-core.js`；canvas 绘制、旋翼动画、粒子、方向键、状态栏、最佳时间和浮层在 `docs/choplifter.js`。
