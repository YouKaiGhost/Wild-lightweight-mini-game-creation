# 扫雷，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/minesweeper.js`](../../docs/minesweeper.js) 和 [`docs/minesweeper.html`](../../docs/minesweeper.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/minesweeper.html`](../../docs/minesweeper.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/minesweeper.html
  ```

- **操作：** 左键或触屏点按翻开。右键、`F` 或“插旗模式”按钮标记格子。`R` 新开一局。方向键移动焦点；Enter 或空格根据插旗模式翻开或标记。
- **规则：** 9 × 9 棋盘，10 颗雷。第一次翻开一定安全：雷在之后才放置，并避开点击格周围的 3 × 3 区域。翻开所有安全格获胜。
- **v0.1 不做：** 难度选择、自定义棋盘、长按插旗、问号标记、排行榜和成绩保存。
- **资源与署名：** 无。格子和符号使用 CSS 与 Unicode。
- **我学到了什么：** 第一次点击安全是放置规则，不是提示。用显式的栈做洪水展开更容易推理；旗子和已翻开的格子是两份独立状态。
- **调参：** 棋盘大小和雷数是 `docs/minesweeper.js` 顶部的两个常量；计时从第一次翻开开始，插旗不会启动计时。
