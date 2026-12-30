# 刚果冒险，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/congo-bongo-core.js`](../../docs/congo-bongo-core.js)、[`docs/congo-bongo.js`](../../docs/congo-bongo.js) 和 [`docs/congo-bongo.html`](../../docs/congo-bongo.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个文件夹。
- **如何运行：** 直接打开 [`docs/congo-bongo.html`](../../docs/congo-bongo.html)，或者启动一个本地静态服务器：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/congo-bongo.html
  ```

- **操作：** 用方向键或 WASD 在等距网格上移动。R 重新开始。触屏时按住方向键攀爬。
- **规则：** 到达等距丛林顶端的神像。椰子会沿着通道滚下来，碰到会损失一条命；在底部带短暂护盾重生。香蕉是可选分数。三个关卡，椰子会越来越多。三条命。
- **计分：** 一根香蕉 100 分，完成一个关卡加 500 × 关卡号。完成三个关卡再加 1,500 + 剩余生命 × 300。最佳最终得分保存在 `localStorage` 的 `wlmg-congo-bongo-best` 里。
- **v0.1 不包含：** 原版多屏路线、猴子、荷叶和奖励关；音效、双人模式和在线排行榜。三个关卡共用同一片菱形网格，只是危险物更多。
- **资源与署名：** 没有外部资源。等距平台、藤蔓、探险家、椰子、香蕉、神像、粒子和横幅都画在 canvas 上。这是对“等距丛林攀爬”玩法的一次原创小号演绎。
- **我学到了什么：** 对角线就是路。等距网格让简单的四向攀爬看起来像穿过一颗钻石，投影本身和迷宫一样重要。另一条经验是滚动的危险物是节拍器：椰子沿着每条通道保持节拍，学会节拍，就是从慌乱攀爬变成计划攀爬的关键。
- **调参位置：** 网格尺寸、洞和香蕉布局、移动计时、危险物数量和速度、生命和计分在 `docs/congo-bongo-core.js`；画面、HUD、触屏方向键、日志、特效、最佳得分和结果卡在 `docs/congo-bongo.js`。
