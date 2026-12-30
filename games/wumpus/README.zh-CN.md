# 寻找 Wumpus，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/wumpus-core.js`](../../docs/wumpus-core.js)、[`docs/wumpus.js`](../../docs/wumpus.js) 和 [`docs/wumpus.html`](../../docs/wumpus.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/wumpus.html`](../../docs/wumpus.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/wumpus.html
  ```

- **操作：** 在终端里输入命令并回车，或使用右侧房间按钮。`go 3` 走到相邻房间。`shoot 3 5 7` 拉弓并让箭穿过相连房间。`fire` 发射，`cancel` 放下弓，`look` 重复警告，`help` 列出命令，`new` 重开。R 新开一局。触屏使用房间按钮、拉弓和放下弓。
- **规则：** 洞穴有十二个房间。一个房间有 Wumpus，两个有陷阱，两个有蝙蝠。你从洞口出发，带着三支箭和三条命。进入陷阱或 Wumpus 房间会掉一条命并回到洞口。蝙蝠会把你丢进随机房间。相邻的危险会给出警告，但不会告诉你具体位置。箭最多穿过三个相连房间；如果经过 Wumpus 就获胜。箭如果绕回你自己的房间，会射中你。
- **计分：** 射中 Wumpus 得 `200 + 50 × 剩余箭数 + 50 × 剩余生命`。最高分保存在 `localStorage` 的 `wlmg-wumpus-best` 键下。
- **v0.1 不做：** 会移动的 Wumpus、持久洞穴地图、房间描述、音效和在线排行榜。
- **资源与署名：** 没有使用原版游戏的资源。灵感来自 Gregory Yob 的 Hunt the Wumpus；这里的洞穴图、房间扫描、终端和猎人标记用 canvas 与 DOM 绘制。
- **我学到了什么：** 命令循环是一种界面，而不是一个文本框。解析器、可点击房间按钮和隐藏地图的揭示共用同一份状态。命令层建立之后，十二个房间也足以做出探索感。
- **调参：** 洞穴图、危险放置、箭路长度、生命、警告和计分在 `docs/wumpus-core.js`；洞穴扫描、终端、键盘/触屏输入、最高分、状态栏和浮层在 `docs/wumpus.js`。
