# 太空侵略者，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/invaders-core.js`](../../docs/invaders-core.js)、[`docs/invaders.js`](../../docs/invaders.js) 和 [`docs/invaders.html`](../../docs/invaders.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/invaders.html`](../../docs/invaders.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/invaders.html
  ```

- **操作：** ← / → 或 A / D 移动。空格射击。P 暂停/继续。R 新开一局。触屏按住左/右按钮，点击发射。
- **规则：** 清掉五行侵略者。阵列整体移动，碰到边缘就下降并反向。玩家射击有短冷却，最多同时两发。侵略者会从每列最下方投弹；被击中三次结束。清空一波后进入更快的一波。
- **计分：** 越靠上的行分数越高。最高分保存在 `localStorage` 的 `wlmg-invaders-best` 键下。
- **v0.1 不做：** 可破坏掩体、UFO 奖励、音效、难度等级和在线排行榜。
- **资源与署名：** 无。飞船、侵略者、子弹、星点和地面全部用 canvas 绘制。
- **我学到了什么：** 一个阵列只需要一个计时器。侵略者越少，共用的移动间隔越短，就能做出经典的加速感，而不需要给每个侵略者单独更新。限制玩家同时存在的子弹，让射击变成一个决定，而不是无脑连发。
- **调参：** 阵列布局、侵略者速度、玩家速度、冷却、投弹节奏、生命和波次推进在 `docs/invaders-core.js`；绘制、输入、暂停、分数和浮层在 `docs/invaders.js`。
