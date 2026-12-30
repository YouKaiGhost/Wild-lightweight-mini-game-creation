# 蜈蚣，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/centipede-core.js`](../../docs/centipede-core.js)、[`docs/centipede.js`](../../docs/centipede.js) 和 [`docs/centipede.html`](../../docs/centipede.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/centipede.html`](../../docs/centipede.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/centipede.html
  ```

- **操作：** 左右方向键或 A / D 移动。空格射击。R 新开一局。触屏按住左、右或射击。
- **规则：** 清掉三波蜈蚣。蘑菇需要两发，蜈蚣节一发。头部撞到墙或蘑菇时会下移一行并反向，每一节身体跟随前一节。蜈蚣到达底部或碰到你会掉一条命并重开当前波。共三条命。
- **计分：** 一节蜈蚣 25 分，打掉一个蘑菇 5 分，清空一波 100 分，完成第三波再加 250 分。最高分保存在 `localStorage` 的 `wlmg-centipede-best` 键下。
- **v0.1 不做：** 跳蚤、蜘蛛、蝎子、毒蘑菇、分裂蜈蚣、音效和在线排行榜。
- **资源与署名：** 没有使用原版游戏的资源。灵感来自 Atari 的 Centipede；这里的花园、蘑菇、蜈蚣、射手和子弹全部用 canvas 绘制。
- **我学到了什么：** 跟随身体不需要寻路：头部选下一格，每一节复制前一节的位置。这一条规则就处理了转弯、下落和整条链绕过蘑菇。
- **调参：** 网格大小、波次长度、蘑菇数量、移动/射击延迟、子弹速度、生命和计分在 `docs/centipede-core.js`；canvas 绘制、输入、状态栏、提示和浮层在 `docs/centipede.js`。
