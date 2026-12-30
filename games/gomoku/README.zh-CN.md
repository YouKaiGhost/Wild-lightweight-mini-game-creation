# 五子棋，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/gomoku-core.js`](../../docs/gomoku-core.js)、[`docs/gomoku-ai.js`](../../docs/gomoku-ai.js)、[`docs/gomoku.js`](../../docs/gomoku.js) 和 [`docs/gomoku.html`](../../docs/gomoku.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/gomoku.html`](../../docs/gomoku.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/gomoku.html
  ```

- **操作：** 你执黑。点击或轻触交叉点落子。方向键移动光标，Enter 或空格落子。U 悔掉上一回合，R 新开一局。
- **规则：** 15 × 15 的自由五子棋。黑棋先行。横、竖或斜线连成五子或更多即获胜。没有禁手、开局规则或长连限制。
- **AI：** 白棋使用一层棋型评分。它先找立即获胜点，再找黑棋下一手会获胜的点并封堵。其余候选点按连续棋子、开放端、五格窗口、双重威胁和中心位置打分。`XX_XX` 这种断开棋型也会被算作威胁。没有开局库或更深搜索。
- **v0.1 不做：** 连珠禁手、开局规则、两层搜索、难度等级、棋钟、本地双人模式和存档。
- **资源与署名：** 无。棋盘、网格、星位、棋子、标记和获胜连线全部用 canvas 绘制。
- **我学到了什么：** 胜负从最后一颗棋子检查，而不是扫描整块棋盘：四个方向加连续棋子就够了。AI 更像排序问题，而不是搜索问题。立即获胜和封堵是硬约束；其他候选点则用连续长度、开放端和五格窗口来评分。这个一层模型足够快，也能做出一个休闲对手。
- **调参：** 棋盘规则和五子连珠判定在 `docs/gomoku-core.js`；候选点评分在 `docs/gomoku-ai.js`；canvas 绘制、输入、悔棋和界面状态在 `docs/gomoku.js`。
