# 滚石，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/boulder-core.js`](../../docs/boulder-core.js)、[`docs/boulder.js`](../../docs/boulder.js) 和 [`docs/boulder.html`](../../docs/boulder.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/boulder.html`](../../docs/boulder.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/boulder.html
  ```

- **操作：** 方向键或 WASD 移动矿工；按住方向会连续移动。R 新开一局。触屏按住方向按钮。
- **规则：** 通过三个洞穴。收集完当前洞穴的所有钻石，出口才会打开，然后走到出口。走进泥土即可挖开；钢墙和岩石会挡路。下方格子为空时，岩石和钻石会下落，也可能从实心地面的边缘滚到空的侧格。被落下的岩石或钻石砸中会损失一条命。
- **生命和时间：** 每个洞穴都有时间限制。被砸中或时间耗尽会损失一条命并重开当前洞穴；分数会回退到进入该洞穴时的分数，所以不能靠死亡刷分。共三条命。
- **计分：** 每颗钻石 10 分。通过一个洞穴加 100 分，再按剩余整秒数每秒加 5 分。最高分保存在 `localStorage` 的 `wlmg-boulder-best` 键下。
- **v0.1 不做：** 推石头、敌人、变形虫、魔法墙、关卡编辑器、音效和在线排行榜。
- **资源与署名：** 没有使用原版游戏的资源。灵感来自 Boulder Dash（Peter Liepa 与 Chris Gray）；这里的洞穴、泥土、钻石、岩石、矿工和出口全部用 canvas 绘制。
- **我学到了什么：** 把下落地形做成独立的计时系统，比塞进玩家移动里更容易推理。把出口做成配额检查也省掉了一整套胜利条件：收集和推进共用同一个数字。
- **调参：** 洞穴地图、时间限制、移动延迟、落石延迟、滚动、生命、计分和出口规则在 `docs/boulder-core.js`；canvas 绘制、按住按键/触屏输入、最高分、状态栏、死亡提示和浮层在 `docs/boulder.js`。
