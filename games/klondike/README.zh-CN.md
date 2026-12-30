# 纸牌接龙，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/klondike-core.js`](../../docs/klondike-core.js)、[`docs/klondike.js`](../../docs/klondike.js) 和 [`docs/klondike.html`](../../docs/klondike.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/klondike.html`](../../docs/klondike.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/klondike.html
  ```

- **操作：** 点牌堆抽一张牌。点一张正面牌，会选中它和下面所有合法的连续牌，再点基础堆或桌面列。双击顶部牌可以直接送到基础堆。R 新开一局。触屏点牌堆、牌和目标。窄屏时棋盘在边框内横向滚动。
- **规则：** 标准单张抽牌接龙。七列桌面初始为 1–7 张牌，只有最后一张正面朝上。桌面按颜色交替降序排列，可以移动任意一段正面降序异色序列。空列只接受 K。基础堆按花色从 A 排到 K。牌堆空时再点一次可以把弃牌堆回收成新牌堆。
- **计分：** 每张基础堆牌 10 分，获胜加 500 分。步数单独统计。最高分保存在 `localStorage` 的 `wlmg-klondike-best` 键下。
- **v0.1 不做：** 三张抽牌、撤销、提示、自动完成、拖放、计时计分和存档。
- **资源与署名：** 没有使用任何商业纸牌接龙的资源。牌面、花色、牌背和桌面全部用 HTML 和 CSS 绘制，花色使用 Unicode 符号。
- **我学到了什么：** 只要每次落牌都问核心同样两个问题——这是不是合法序列，目标堆是否接受第一张牌——UI 就可以保持很薄。回收弃牌不是新规则，只是把弃牌堆重新发回牌堆。
- **调参：** 牌组、发牌、牌堆/弃牌堆、序列、基础堆、步数和计分在 `docs/klondike-core.js`；DOM 牌面、选择、点击/双击移动、横向滚动、状态栏和浮层在 `docs/klondike.js`。
