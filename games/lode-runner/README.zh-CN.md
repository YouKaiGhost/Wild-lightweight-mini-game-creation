# 淘金者，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/lode-runner-core.js`](../../docs/lode-runner-core.js)、[`docs/lode-runner.js`](../../docs/lode-runner.js) 和 [`docs/lode-runner.html`](../../docs/lode-runner.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/lode-runner.html`](../../docs/lode-runner.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/lode-runner.html
  ```

- **操作：** 方向键或 WASD 移动一格。Q 向左挖，E 向右挖。R 新开一局。触屏使用方向键和两个挖掘按钮。
- **规则：** 收集所有金子，然后到达出口。上下移动只能走梯子和绳子；墙会挡路。玩家每隔一次行动，守卫会沿最短路径走一步，移动规则和玩家相同。碰到守卫会掉一条命并重置双方位置；已经收集的金子会保留。
- **挖掘：** 可以把相邻的砖墙挖成洞。玩家能穿过洞，守卫不能。洞会在几回合后填回去；如果玩家正站在洞里，会等玩家离开再填。挖洞是切断守卫路线的主要办法。
- **计分：** 一块金子 50 分，过关再加 100 分。最高分保存在 `localStorage` 的 `wlmg-lode-runner-best` 键下。
- **范围说明：** 这是淘金者的回合制读法。为了让关卡和守卫在小网格上保持可读，省略了实时重力与跳跃，但保留了梯子、绳子、金子、出口、守卫和临时洞。
- **v0.1 不做：** 实时平台跳跃、多个守卫、下落、关卡编辑器和在线排行榜。
- **资源与署名：** 没有使用原版游戏的资源。灵感来自 Brøderbund 的 Lode Runner；这里的砖块、跑者、守卫、金子、梯子和出口全部用 canvas 绘制。
- **我学到了什么：** 把平台游戏改成回合制，主要变成路径问题。守卫的 BFS 和玩家的合法移动共用同一套梯子规则；挖洞只在几个回合内改变图，所以每个洞都是一条临时边。
- **调参：** 关卡地图、移动、守卫 BFS、洞、金子、计分和胜负在 `docs/lode-runner-core.js`；绘制、键盘/触屏输入、最高分、状态栏和浮层在 `docs/lode-runner.js`。
