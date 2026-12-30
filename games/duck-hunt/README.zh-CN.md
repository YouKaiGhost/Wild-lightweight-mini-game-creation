# 打鸭子，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/duck-hunt-core.js`](../../docs/duck-hunt-core.js)、[`docs/duck-hunt.js`](../../docs/duck-hunt.js) 和 [`docs/duck-hunt.html`](../../docs/duck-hunt.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/duck-hunt.html`](../../docs/duck-hunt.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/duck-hunt.html
  ```

- **操作：** 移动指针瞄准，点击或轻触射击。画布聚焦时，方向键移动准星，空格开火。R 新开一局。浮层里的“开始一局”会放出第一只鸭子。
- **规则：** 一局十只鸭子。每只鸭子有三发子弹，会在空中停留六秒多一点，然后飞走。命中的话鸭子立刻结束；三发都打偏，鸭子逃走。准星进入鸭子的命中半径内就算命中。
- **计分：** 命中得 100 分，加上每发未使用子弹的 40 分，所以第一发命中是 180 分，最后一发命中是 100 分。完美一局是 1800 分。最高分保存在 `localStorage` 的 `wlmg-duck-hunt-best` 键下。
- **v0.1 不做：** 多回合、难度选择、飞碟、音效、双人模式和在线分数。
- **资源与署名：** 没有使用原版游戏的资源。灵感来自任天堂的 Duck Hunt；这里的天空、山丘、草地、鸭子、狗、准星和羽毛全部用 canvas 绘制。
- **我学到了什么：** 命中判定就是准星和鸭子中心的一次平方距离比较，不需要像素蒙版，也不需要子弹飞行模拟。三发子弹的预算让每次射击都变成一个小决定，因为越晚命中分数越低。
- **调参：** 鸭子数量、子弹数、命中半径、飞行时间、等待时间、移动范围和计分在 `docs/duck-hunt-core.js`；指针/键盘瞄准、canvas 绘制、粒子、状态栏、最高分和浮层在 `docs/duck-hunt.js`。
