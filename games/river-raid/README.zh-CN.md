# 河流突袭，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/river-raid-core.js`](../../docs/river-raid-core.js)、[`docs/river-raid.js`](../../docs/river-raid.js) 和 [`docs/river-raid.html`](../../docs/river-raid.html)。可玩版本放在 `docs/`。
- **如何运行：** 打开 [`docs/river-raid.html`](../../docs/river-raid.html)，或运行 `python3 -m http.server 8000 --directory docs` 后打开 `http://localhost:8000/river-raid.html`。
- **操作：** 左右方向键或 A/D 转向；按住空格、F 或 J 射击；R 重新开始。触屏上按住左/右移动，按住射击开火。
- **规则：** 飞过三个河段。撞到任一侧河岸会损失一条命。燃料持续消耗；飞过金色燃料库补充 35 点燃料并得 50 × 河段分。可以射击船只（100 × 河段分）、需要两击的坦克（150 × 河段分）和桥梁（500 × 河段分，5 点生命）。每段尽头有桥挡住卷动，击毁后通过并加 300 × 河段分。燃料耗尽或撞岸会损失一条命、重置到河心并获得 1.5 秒无敌。三个河段，三条命；通过第三段再加 1,500 + 剩余生命 × 250。最佳得分保存在 `wlmg-river-raid-best`。
- **v0.1 不包含：** 原版的完整连续大地图、直升机、气球、精确桥梁/敌人布局和音效。
- **资源与署名：** 所有画面均为原创 canvas 绘制（河流、河岸、树木、战机、船只、坦克、桥、燃料库、粒子）。
- **我学到了什么：** 飞过燃料库是路线决策，而桥梁把滚动变成检查点时燃料仍在消耗。
- **调参位置：** 几何、速度、燃料消耗/补充、物体、河段、计分和生命在 `docs/river-raid-core.js`；画面、HUD、输入、日志、特效、最佳得分和结果卡在 `docs/river-raid.js`。
