# 四子棋，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/connect4-core.js`](../../docs/connect4-core.js)、[`docs/connect4-ai.js`](../../docs/connect4-ai.js)、[`docs/connect4.js`](../../docs/connect4.js) 和 [`docs/connect4.html`](../../docs/connect4.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/connect4.html`](../../docs/connect4.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/connect4.html
  ```

- **操作：** 你执红。点击或触屏点格子，在该列落子。方向键移动焦点；Enter 或空格落子。U 悔掉上一回合（你的走子加引擎应招）；R 新开一局。
- **规则：** 7 × 6 棋盘，红方先行。棋子落到该列最低的空行。横、竖或两条斜线任意方向连成四子获胜；棋盘填满且无人连成四子为和棋。
- **AI：** 黄方使用深度 6 的 alpha-beta，评估四格窗口、偏好中间列，并通过搜索识别立即获胜和堵截。没有开局库，没有难度菜单。引擎思考时棋盘会锁定。
- **棋谱：** v0.1 没有着法记录。悔棋保存完整局面，一次撤销玩家走子和引擎应招。
- **v0.1 不做：** 难度等级、本地双人、棋钟、着法记录、音效和存档。
- **资源与署名：** 无。棋子和棋盘使用 CSS 绘制。
- **我学到了什么：** 一步棋是一列，而不是一个格子。重力让最低的空行成为唯一合法落点，所以一个 `drop` 函数可以同时服务玩家、AI 和测试。评估函数复用所有四格窗口，而不是为每条线重新走一遍棋盘；中间列的小加分让引擎下得更自然。测试局面上深度 6 的 alpha-beta 只需几百毫秒，足够锁住棋盘并显示思考状态。
- **调参：** 棋盘尺寸、落子和胜负判断在 `docs/connect4-core.js`；搜索深度、窗口权重和中间列偏好在 `docs/connect4-ai.js`；交互和悔棋在 `docs/connect4.js`。
