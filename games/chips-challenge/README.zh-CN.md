# 芯片挑战，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/chips-core.js`](../../docs/chips-core.js)、[`docs/chips.js`](../../docs/chips.js) 和 [`docs/chips.html`](../../docs/chips.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/chips.html`](../../docs/chips.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/chips.html
  ```

- **操作：** 方向键或 WASD 移动一格。R 新开一局。触屏使用方向按钮；按住方向会连续移动。
- **规则：** 收集完本关所有芯片，然后走到出口。走到芯片上会收集它。彩色钥匙会进入一个小钥匙串；走到同色门上会消耗一把钥匙，并把门变成地板。水和火会损失一条命并重开当前关卡，分数回退到进关时的值。共三条命、三个关卡。
- **计分：** 每枚芯片和每把钥匙 10 分，通过一个关卡再加 100 分。最高分保存在 `localStorage` 的 `wlmg-chips-best` 键下。
- **v0.1 不做：** 靴子、推块、怪物、传送门、冰面、关卡编辑器和在线排行榜。
- **资源与署名：** 没有使用原版游戏的资源。灵感来自 Chip's Challenge（Chuck Sommerville / Epyx）；这里的格子、钥匙、门、危险格、Chip 和出口全部用 canvas 绘制。
- **我学到了什么：** 钥匙是消耗品，而不是永久能力：花掉一把并把门变成地板，可以让移动规则保持很小。危险格最适合理解成一个重开按钮，重新加载关卡并把分数回退。
- **调参：** 关卡地图、芯片数量、钥匙/门行为、生命、计分和危险重置在 `docs/chips-core.js`；canvas 绘制、移动输入、钥匙串、最高分、提示、状态栏和浮层在 `docs/chips.js`。
