# 送报男孩，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/paperboy-core.js`](../../docs/paperboy-core.js)、[`docs/paperboy.js`](../../docs/paperboy.js) 和 [`docs/paperboy.html`](../../docs/paperboy.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/paperboy.html`](../../docs/paperboy.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/paperboy.html
  ```

- **操作：** 用左右方向键或 A/D 骑行。按 Q 投左，E 投右。R 新开一条路线。触屏时按住左右按钮骑行，点“投左”或“投右”送报。
- **规则：** 骑过三天的滚动街道。看到订阅户的蓝色邮箱靠近时投出报纸。送到加分；砸到非订阅户的窗户扣分。汽车和狗会拿走三条命中的一条。完成三天路线即获胜。投空不扣分，但错过一个订阅户就少一次机会。
- **计分：** 送到一份报纸加 100 分，砸碎窗户扣 50 分，每完成一天有额外奖励。骑完整条路线还有生命奖励。最佳最终得分保存在 `localStorage` 的 `wlmg-paperboy-best` 键下。
- **v0.1 不做：** 完整一周、报纸头条、训练模式、更多障碍、路线编辑器、音效和在线分数。
- **资源与署名：** 没有外部资源。街道、房屋、邮箱、自行车、汽车、狗、报纸、粒子和横幅全部用 canvas 绘制。这是对滚动送报路线的一个原创小解释。
- **我学到了什么：** 投掷是一个时间窗口，不是点击。路线也会变成一张时间表：订阅户、汽车和狗把街道排成节奏，每一次送报都在和“先躲开”竞争。
- **调参：** 路线长度、天数、滚动速度、投掷距离、房屋间距、订阅户概率、障碍数量、移动和计分在 `docs/paperboy-core.js`；canvas 绘制、状态栏、骑行/投掷控制、记录、特效、最佳成绩和结果卡在 `docs/paperboy.js`。
