# 打砖块进阶，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/arkanoid-core.js`](../../docs/arkanoid-core.js)、[`docs/arkanoid.js`](../../docs/arkanoid.js) 和 [`docs/arkanoid.html`](../../docs/arkanoid.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/arkanoid.html`](../../docs/arkanoid.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/arkanoid.html
  ```

- **操作：** 左右方向键或 A/D 移动挡板。空格或回车发球。R 新开一局。触屏时在球场上拖动或按住 ◀ ▶ 移动，再按 Launch 发球。
- **规则：** 一关一关清空砖墙。每三关，砖块清完后会进入第二阶段：典狱长在顶部移动、丢下会下落的弹舱，必须用球把它的生命打空。弹舱碰到挡板会损失一条命；激光可以打掉弹舱。打碎砖块可能掉落道具：宽挡板、多球、慢球、自动激光或额外生命。三条命用完，本局结束。
- **计分：** 砖块、击中典狱长、道具和通关奖励都会加分。最佳最终得分保存在 `localStorage` 的 `wlmg-arkanoid-best` 键下。
- **v0.1 不做：** 关卡编辑器、更多 Boss、导弹、敌机、音效和在线分数。
- **资源与署名：** 没有外部资源。球场、砖块、挡板、球、典狱长、弹舱、道具、激光和粒子全部用 canvas 绘制。这是对打砖块循环的一个原创小解释。
- **我学到了什么：** 挡板就是瞄准器：球撞到的位置决定弹出去的角度。在砖墙后面加一个 Boss，可以复用同一颗球和同一块挡板，却把问题从“清墙”换成“打一个会移动的目标”。
- **调参：** 球场大小、砖块网格、挡板宽度/速度、球速、关卡行数、道具概率/持续时间、典狱长生命/速度、弹舱速度、生命和计分在 `docs/arkanoid-core.js`；canvas 绘制、状态栏、触屏控制、特效、最佳成绩和浮层在 `docs/arkanoid.js`。
