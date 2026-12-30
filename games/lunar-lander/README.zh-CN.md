# 登月舱，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/lunar-lander-core.js`](../../docs/lunar-lander-core.js)、[`docs/lunar-lander.js`](../../docs/lunar-lander.js) 和 [`docs/lunar-lander.html`](../../docs/lunar-lander.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/lunar-lander.html`](../../docs/lunar-lander.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/lunar-lander.html
  ```

- **操作：** ← / → 或 A / D 旋转。↑ / W 推进。R 新开一局。触屏按住旋转和推进按钮。
- **规则：** 保持直立，在发光的平台上着陆。安全窗口包括小角度、较低的垂直速度和有限的水平漂移。推进消耗燃料。坠毁会掉一条命并允许重试；三次坠毁结束任务。三个平台之后到达月面基地。
- **计分：** 成功着陆得 100 分，加上每单位剩余燃料 5 分。最高分保存在 `localStorage` 的 `wlmg-lunar-best` 键下。
- **v0.1 不做：** 地形变形、移动平台、多推进器、音效和在线排行榜。
- **资源与署名：** 没有使用原版游戏的资源。灵感来自 Atari 的 Lunar Lander；这里的登月舱、地形、平台、星星和推进火焰全部用 canvas 绘制。
- **我学到了什么：** 在无处可藏的时候，重力本身就是整张关卡。平台位置确定之后，难度全在着陆容差：角度、垂直速度和水平漂移。燃料条把这些容差变成一条路线计划。
- **调参：** 重力、推进、旋转、燃料消耗、着陆容差、地形、平台、生命和计分在 `docs/lunar-lander-core.js`；绘制、键盘/触屏输入、速度/高度读数、最高分、状态栏和浮层在 `docs/lunar-lander.js`。
