# 间谍猎人，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/spy-hunter-core.js`](../../docs/spy-hunter-core.js)、[`docs/spy-hunter.js`](../../docs/spy-hunter.js) 和 [`docs/spy-hunter.html`](../../docs/spy-hunter.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/spy-hunter.html`](../../docs/spy-hunter.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/spy-hunter.html
  ```

- **操作：** 左右方向键或 A/D 转向。上/W 加速，下/S 刹车。空格或 F 开火。O 或 Shift 在车前放油。R 新开一局。触屏时按住 ◀ 或 ▶ 转向，按住 Fire 开火，点 Oil 放油；赛车保持基础速度。
- **规则：** 在四车道公路上行驶。车流从上方接近，可以射掉或绕开。撞车会损失三条命中的一条，并获得短暂无敌时间。绿色武器车可以直接开上去收集：加 500 分、获得 12 秒双枪和两摊油。油量有限；每摊油会让经过的车流打滑出局。三条命用完，本局结束。
- **计分：** 击毁车流和让对手打滑都能得分，距离每 10 米加 1 分。最佳最终得分保存在 `localStorage` 的 `wlmg-spy-hunter-best` 键下。
- **v0.1 不做：** 岔路、船只、直升机、导弹、烟雾弹、敌方武器、音效和在线分数。
- **资源与署名：** 没有外部资源。公路、路肩、树木、汽车、武器车、子弹、油污和粒子全部用 canvas 绘制。这是对公路追逐的一个原创小解释。
- **我学到了什么：** 每条车道都是一份小预算：玩家用转向决定要不要花掉它，油门决定空档多快到来。武器车则把一个生存工具变成了路线选择。
- **调参：** 车道数量、玩家速度、加速度、生命、油量、双枪时间、敌人速度、生成频率、关卡距离和计分在 `docs/spy-hunter-core.js`；canvas 绘制、状态栏、触屏控制、特效、最佳成绩和浮层在 `docs/spy-hunter.js`。
