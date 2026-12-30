# 疯狂弹珠，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/marble-madness-core.js`](../../docs/marble-madness-core.js)、[`docs/marble-madness.js`](../../docs/marble-madness.js) 和 [`docs/marble-madness.html`](../../docs/marble-madness.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/marble-madness.html`](../../docs/marble-madness.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/marble-madness.html
  ```

- **操作：** 方向键或 WASD 倾斜棋盘。弹珠会朝选定方向加速，松手后保留动量。R 新开一局。触屏按住倾斜按钮。
- **规则：** 在计时结束前到达发光终点。墙会把弹珠弹开；掉进洞或时间耗尽会掉一条命并重开当前赛道。共三条命、三个赛道。过关得 100 分，加上每剩余一秒 5 分。
- **计分：** 只有通关才得分。最高分保存在 `localStorage` 的 `wlmg-marble-best` 键下。
- **范围说明：** 物理是俯视倾斜模型，配 3D 观感的方块和斜面区域，不是完整 3D 弹珠赛道。目标是在一屏内保留动量与摩擦的手感。
- **v0.1 不做：** 完整 3D 高度、真实坡道、敌人、分屏竞速、音效和在线排行榜。
- **资源与署名：** 没有使用原版游戏的资源。灵感来自 Atari Games 的 Marble Madness；这里的弹珠、赛道、墙、洞、终点和斜面全部用 canvas 绘制。
- **我学到了什么：** 摩擦才是真正的控制器：加速度决定弹珠能跑多快，阻力决定它能不能停下来。洞比墙更有意思，因为它们增加路线风险，却不关闭路线。
- **调参：** 加速度、阻力、速度上限、墙面反弹、关卡赛道、洞、斜面、计时、生命和计分在 `docs/marble-madness-core.js`；绘制、键盘/触屏输入、计时 HUD、最高分和浮层在 `docs/marble-madness.js`。
