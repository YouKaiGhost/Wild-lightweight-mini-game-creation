# Columns，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/columns-core.js`](../../docs/columns-core.js)、[`docs/columns.js`](../../docs/columns.js) 和 [`docs/columns.html`](../../docs/columns.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/columns.html`](../../docs/columns.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/columns.html
  ```

- **操作：** 左右方向键或 A/D 移动三连。上、W 或 X 旋转。下/S 软降。空格或回车硬降。R 新开一局。触屏时使用 ◀ ▶、↻、▼ 和 ⇓。
- **规则：** 8×14 的棋盘接收落下的三连彩色宝石。三连初始竖着，可以旋转成横排。三块以上同色宝石横、竖或斜连成一线即可消除。消除后其余宝石受重力下落，同一次落下中再次匹配就是连锁。每消除 10 条线提升一级，下落也会更快。新三连放不下时，本局结束。
- **计分：** 消除宝石、连线奖励和连锁倍率都会加分。最佳最终得分保存在 `localStorage` 的 `wlmg-columns-best` 键下。
- **v0.1 不做：** 双人对战、暂存、特殊宝石、垃圾行、音效和在线分数。
- **资源与署名：** 没有外部资源。棋盘、宝石、落点虚影、下一个预览、粒子和横幅全部用 canvas 绘制。这是对下落三连谜题的一个原创小解释。
- **我学到了什么：** 三连是一个关于形状和列的小决定，而重力让每次消除都可能变成下一次消除。连锁倍率把“清理棋盘”变成了“布置下一次下落”的问题。
- **调参：** 棋盘大小、颜色数量、下落间隔、软降倍率、连线计分、升级阈值和下一组宝石袋在 `docs/columns-core.js`；canvas 绘制、状态栏、触屏控制、特效、最佳成绩和浮层在 `docs/columns.js`。
