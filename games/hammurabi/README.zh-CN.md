# 汉谟拉比，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/hammurabi-core.js`](../../docs/hammurabi-core.js)、[`docs/hammurabi.js`](../../docs/hammurabi.js) 和 [`docs/hammurabi.html`](../../docs/hammurabi.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/hammurabi.html`](../../docs/hammurabi.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/hammurabi.html
  ```

- **操作：** 修改买地、卖地的英亩数，以及食用和播种的蒲式耳数，然后按“下一年”。R 新开一局。触屏时使用数字输入框和页面按钮。
- **规则：** 统治 10 年。初始有 100 人、1,000 英亩土地和 2,800 蒲式耳粮食。每人每年吃 20 蒲式耳。每播下 1 蒲式耳可覆盖 1 英亩。土地可以按当前价格买卖。收成是每英亩 1–6 蒲式耳，老鼠最多吃掉 25%。吃饱的人口增长 5%；饿死人可能让统治结束。得分 = 人口 + 土地 / 10 + 蒲式耳 / 100。允许卖地，而且欠收之后卖地往往就是换粮的办法。
- **计分：** 最终得分作为最佳成绩保存在 `localStorage` 的 `wlmg-hammurabi-best` 键下。
- **v0.1 不做：** 多个王国、收成和老鼠之外的随机事件、贸易品、难度设置、音效和在线分数。
- **资源与署名：** 没有外部资源。天空、田地、房屋、塔庙、粮仓和河流全部用 canvas 绘制。这是对古代资源管理游戏的一个原创小解释。
- **我学到了什么：** 土地、食物和种子都来自同一份蒲式耳预算，所以每个数字都会改变下一年的选择。随机性在决定之后作为书面报告出现，比在决定时藏成未知状态更好玩。
- **调参：** 年数、初始资源、每人粮食消耗、增长率、收成范围、老鼠比例和得分权重在 `docs/hammurabi-core.js`；canvas 绘制、分配表单、校验提示、最佳成绩和浮层在 `docs/hammurabi.js`。
