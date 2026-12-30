# 骑士对决，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/joust-core.js`](../../docs/joust-core.js)、[`docs/joust.js`](../../docs/joust.js) 和 [`docs/joust.html`](../../docs/joust.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/joust.html`](../../docs/joust.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/joust.html
  ```

- **操作：** 左右方向键或 A / D 移动。上、W 或空格拍翼。R 新开一局。触屏使用左、右和拍翼按钮。
- **规则：** 清掉三波骑手。拍翼会给一个向上的冲量，重力会把你拉回来。绿色平台可以从上方落上去，也可以走下去。碰到敌人时，更高的一方赢：如果你的中心在对方上方，就把对方撞下坐骑；否则你会掉一条命。共三条命，会在底部重生。
- **计分：** 每撞下一名骑手 100 分，清空一波再加 100 分，完成第三波再加 250 分。最高分保存在 `localStorage` 的 `wlmg-joust-best` 键下。
- **v0.1 不做：** 蛋、会塌的平台、不同敌人类型、岩浆、音效和在线排行榜。
- **资源与署名：** 没有使用原版游戏的资源。灵感来自 Williams Electronics 的 Joust；这里的竞技场、平台、鸟坐骑、骑手、长矛和月亮全部用 canvas 绘制。
- **我学到了什么：** 拍翼做成冲量比做成持续推力更有手感。对冲本身只需要一个比较：谁的中心更高。这样决斗保持可读，技巧留在接近对手的过程里。
- **调参：** 重力、拍翼冲量、加速度、平台位置、波次人数、碰撞规则、生命和计分在 `docs/joust-core.js`；canvas 绘制、输入、状态栏、死亡提示、最高分和浮层在 `docs/joust.js`。
