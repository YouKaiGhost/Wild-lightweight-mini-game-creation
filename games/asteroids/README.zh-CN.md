# 小行星，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/asteroids-core.js`](../../docs/asteroids-core.js)、[`docs/asteroids.js`](../../docs/asteroids.js) 和 [`docs/asteroids.html`](../../docs/asteroids.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/asteroids.html`](../../docs/asteroids.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/asteroids.html
  ```

- **操作：** ← / → 或 A / D 旋转。↑ / W 推进。空格射击。P 暂停/继续。R 新开一局。触屏按住旋转 / 推进，点击发射。
- **规则：** 清掉所有岩石，三条命用完就结束。大岩石裂成两块中岩石，中岩石裂成两块小岩石。飞船、岩石和子弹都会从屏幕一边穿到另一边。清空场地后进入下一波。
- **计分：** 大岩石 20 分，中岩石 50 分，小岩石 100 分。最高分保存在 `localStorage` 的 `wlmg-asteroids-best` 键下。
- **v0.1 不做：** UFO、瞬移、护盾、推进音效、固定岩石阵型、难度选择和在线排行榜。
- **资源与署名：** 无。飞船、岩石、子弹、星点和背景全部用 canvas 绘制。
- **我学到了什么：** 坐标环绕很容易，距离环绕才是接缝处碰撞出错的根源。把一块大岩石裂成两块更快的小岩石，也让每一波有了难度曲线，而不需要增加新的生成器。
- **调参：** 飞船速度、旋转、子弹寿命、岩石半径和分数、分裂、波次生成和碰撞规则在 `docs/asteroids-core.js`；绘制、输入、暂停、最高分、状态栏和浮层在 `docs/asteroids.js`。
