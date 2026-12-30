# 太空大战，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/spacewar-core.js`](../../docs/spacewar-core.js)、[`docs/spacewar.js`](../../docs/spacewar.js) 和 [`docs/spacewar.html`](../../docs/spacewar.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/spacewar.html`](../../docs/spacewar.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/spacewar.html
  ```

- **操作：** 左右方向键或 A/D 旋转。上/W 推进。空格或 F 开火。R 新开一局。触屏时按住 ◀ 或 ▶ 旋转，按住推进点火，按住开火射击。
- **规则：** 两艘飞船围绕中央恒星决斗。推进改变的是速度，不是朝向；恒星的引力会弯曲两艘飞船的飞行轨迹。鱼雷走直线，会被恒星吸收。命中会摧毁飞船；被毁的飞船会在短暂延迟后重建。玩家有三条命，每击毁一艘敌船加 100 分并提升敌方等级。掉进恒星也会摧毁飞船。玩家最后一艘飞船被毁时，本局结束。
- **计分：** 每击毁一艘敌船 100 分。最佳最终得分保存在 `localStorage` 的 `wlmg-spacewar-best` 键下。
- **v0.1 不做：** 超空间、本地双人、燃料、水雷、小行星带、音效和在线分数。
- **资源与署名：** 没有外部资源。星野、引力恒星、轨道环、飞船、鱼雷和粒子全部用 canvas 绘制。这是对 1962 年决斗的一个原创小解释。
- **我学到了什么：** 推进是一次冲量，不是转向。恒星既是双方共同的障碍，也是免费的转向力，所以安全的轨道和合适的射击位置经常是同一个决定。
- **调参：** 引力、转向速度、推进力、速度上限、鱼雷速度/寿命、生命、重生时间、无敌时间和 AI 难度在 `docs/spacewar-core.js`；canvas 绘制、状态栏、触屏控制、特效、最佳成绩和浮层在 `docs/spacewar.js`。
