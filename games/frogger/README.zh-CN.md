# 青蛙过河，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/frogger-core.js`](../../docs/frogger-core.js)、[`docs/frogger.js`](../../docs/frogger.js) 和 [`docs/frogger.html`](../../docs/frogger.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/frogger.html`](../../docs/frogger.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/frogger.html
  ```

- **操作：** 方向键或 WASD 跳一格。R 新开一局。触屏使用跳跃方向键。
- **规则：** 踩着移动的木头穿过五条水道，在中间安全区休息，再穿过五条公路躲开车，最后进入三个家之一。水里没有木头、碰到汽车都会掉一条命。填满三个家过关；完成三个关卡通关。共三条命。
- **计分：** 向新的最远行前进得 10 分，每回家一次得 50 分，过关再加 100 分。最高分保存在 `localStorage` 的 `wlmg-frogger-best` 键下。
- **v0.1 不做：** 乌龟、会下沉的木头、鳄鱼、计时器和在线排行榜。
- **资源与署名：** 没有使用原版游戏的资源。灵感来自 Konami 的 Frogger；这里的青蛙、木头、汽车、河流、公路和家全部用 canvas 绘制。
- **我学到了什么：** 青蛙可以继续按离散格子跳跃，而木头在它脚下连续移动。把木头速度加到玩家位置上，就是让水道和公路手感不同的关键。
- **调参：** 车道速度、方向、木头和汽车尺寸、关卡加速、家、生命、计分和碰撞在 `docs/frogger-core.js`；绘制、键盘/触屏输入、最高分、状态栏和浮层在 `docs/frogger.js`。
