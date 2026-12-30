# 柠檬水摊，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/lemonade-core.js`](../../docs/lemonade-core.js)、[`docs/lemonade.js`](../../docs/lemonade.js) 和 [`docs/lemonade.html`](../../docs/lemonade.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/lemonade.html`](../../docs/lemonade.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/lemonade.html
  ```

- **操作：** 拖动价格和杯数滑杆，然后点“卖出今天”。天气会在卖出前显示；没卖掉的杯子会浪费。焦点不在滑杆上时，按 R 可以新开一季。
- **规则：** 有十天和 20.00 美元。每杯成本 0.12 美元。设置价格和制作杯数；需求 = 天气 × 价格 × 一点噪声。卖出的杯子按定价收入，没卖掉的会浪费，然后进入下一天。最终现金就是成绩。
- **天气：** 炎热和晴天需求高，多云一般，下雨需求低。面板会在你决定前显示天气和需求提示。
- **计分：** 最佳最终现金保存在 `localStorage` 的 `wlmg-lemonade-best` 键下。
- **v0.1 不做：** 原料、冰块、员工、多个摊位、广告、随机事件、难度选择和在线排行榜。
- **资源与署名：** 无。摊位、天气、水壶、杯子和场景全部用 CSS 图形绘制。
- **我学到了什么：** 一个经营游戏可以一天只做一次交易。有趣的地方不是模拟循环，而是把天气、价格、库存和结果展示得足够清楚，让下一次决定看起来有依据。
- **调参：** 天数、起始现金、每杯成本、天气权重、价格敏感度、需求噪声和每日交易在 `docs/lemonade-core.js`；滑杆、场景、天气标签、日报、最佳现金和季末浮层在 `docs/lemonade.js`。
