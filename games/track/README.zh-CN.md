# 田径，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/track-core.js`](../../docs/track-core.js)、[`docs/track.js`](../../docs/track.js) 和 [`docs/track.html`](../../docs/track.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/track.html`](../../docs/track.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/track.html
  ```

- **操作：** 等 GO，然后交替按左、右方向键（或 A、D）。触屏交替点两个大箭头按钮。R 新开一场比赛。
- **规则：** 比赛距离 100 米。倒计时 3.2 秒；GO 之前的任何跑步输入都算起跑犯规，必须重开。GO 之后，每次交替按键都会加速，摩擦力则持续减速。冲过终点线记录时间。
- **计分：** 成绩是完赛时间（秒）。最佳时间保存在 `localStorage` 的 `wlmg-track-best` 键下。
- **v0.1 不做：** 跳远、标枪、跨栏、多轮预赛、难度选择、幽灵跑者、音效和在线排行榜。
- **资源与署名：** 没有外部资源。跑道、体育场、观众、跑者和倒计时全部用 canvas 绘制。这是对经典田径连打游戏的一个原创小解释。
- **我学到了什么：** 倒计时是真正的时机窗口，不是装饰：抢跑有后果。比赛本身就是每次交替按键的固定冲量与每帧摩擦力之间的简单平衡。
- **调参：** 距离、最大速度、摩擦力、按键冲量、倒计时长度和最小按键间隔在 `docs/track-core.js`；canvas 绘制、跑者动画、起跑/抢跑浮层、按键、最佳时间和状态栏在 `docs/track.js`。
