# 导弹指挥官，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/missile-core.js`](../../docs/missile-core.js)、[`docs/missile.js`](../../docs/missile.js) 和 [`docs/missile.html`](../../docs/missile.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/missile.html`](../../docs/missile.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/missile.html
  ```

- **操作：** 点击或轻触希望爆炸的位置。最近的、还有弹药的弹药库会发射。R 新开一局。
- **规则：** 在三波来袭导弹中守住六座城市。每个弹药库有十发弹药，三个库共享防御。拦截弹会变成一个先扩大再收缩的圆，摧毁范围内的来袭导弹。到达地面的导弹会摧毁目标城市或弹药库。所有城市失守时游戏结束。
- **波次与计分：** 拦截一枚导弹 25 分。清空一波时，每座存活城市加 25 分。完成第三波再加 200 分，并按每座存活城市加 50 分。最高分保存在 `localStorage` 的 `wlmg-missile-best` 键下。
- **v0.1 不做：** 智能炸弹、轰炸机、卫星、难度选择、音效和在线排行榜。
- **资源与署名：** 没有使用原版游戏的资源。灵感来自 Atari 的 Missile Command；这里的雷达、城市、弹药库、弹道和爆炸全部用 canvas 绘制。
- **我学到了什么：** 拦截本身只是“敌人位置到一个随时间变化的半径”的距离判断。真正的紧张感来自弹药预算：画一个爆炸很便宜，花一发弹药却很贵。
- **调参：** 波次数量、速度、生成间隔、弹药库容量、爆炸半径、计分和波次奖励在 `docs/missile-core.js`；雷达绘制、准星、指针输入、状态栏、提示和浮层在 `docs/missile.js`。
