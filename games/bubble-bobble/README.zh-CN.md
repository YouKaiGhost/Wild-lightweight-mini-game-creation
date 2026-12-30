# 泡泡龙，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/bubble-bobble-core.js`](../../docs/bubble-bobble-core.js)、[`docs/bubble-bobble.js`](../../docs/bubble-bobble.js) 和 [`docs/bubble-bobble.html`](../../docs/bubble-bobble.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/bubble-bobble.html`](../../docs/bubble-bobble.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/bubble-bobble.html
  ```

- **操作：** 左右方向键或 A/D 移动。空格或上键跳跃。F 或 X 吹泡泡。R 新开一局。触屏时按住 ◀ 或 ▶ 移动，按住 Jump 跳跃，按住 Bubble 吹泡泡。
- **规则：** 清空每个一屏房间里的怪物。泡泡先向前飞，然后向上飘；碰到怪物的泡泡会把它困住。碰一下被困的泡泡，或者让它飘到顶端，就能打破它并得分。怪物碰到玩家会损失一条命并重置当前房间，但分数和剩余生命会保留。清空所有怪物后进入下一房间，获得奖励，怪物也会更快、更多。三条命用完，本局结束。
- **计分：** 被困怪物按类型值 100–150 分，每完成一个房间加 250 分。最佳最终得分保存在 `localStorage` 的 `wlmg-bubble-bobble-best` 键下。
- **v0.1 不做：** 双人模式、水果、水流、Boss 房间、秘密、音效和在线分数。
- **资源与署名：** 没有外部资源。房间、月亮、架子、小龙、怪物、泡泡和粒子全部用 canvas 绘制。这是对泡泡平台循环的一个原创小解释。
- **我学到了什么：** 泡泡是一个小状态机——飞行、漂浮、困住、破裂——把这些状态分开，拥挤的房间也能保持可读。死亡时只重置房间，让玩家能干净地重试，又不会抹掉整局的历史。
- **调参：** 房间大小、架子、玩家速度/跳跃、重力、泡泡速度、冷却、生命、怪物数量/速度和房间奖励在 `docs/bubble-bobble-core.js`；canvas 绘制、状态栏、触屏控制、特效、最佳成绩和浮层在 `docs/bubble-bobble.js`。
