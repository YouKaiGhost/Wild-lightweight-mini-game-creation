# 珠玑妙算，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/mastermind-core.js`](../../docs/mastermind-core.js)、[`docs/mastermind.js`](../../docs/mastermind.js) 和 [`docs/mastermind.html`](../../docs/mastermind.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/mastermind.html`](../../docs/mastermind.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/mastermind.html
  ```

- **操作：** 点击颜色或按 1–6 放下一颗棋子。Backspace 或 Delete 移除最后一颗。填满四颗后按回车提交。R 开一局新密码。触屏点颜色，再点提交。
- **规则：** 十次机会猜出隐藏的四色密码。每次提交后，位置和颜色都对的棋子计为“位置对”；颜色对但位置不对的计为“颜色对”。允许重复颜色。猜中密码即胜利；十次都没中会揭晓密码。
- **计分：** 最佳成绩是猜中密码所用的最少次数，保存在 `localStorage` 的 `wlmg-mastermind-best` 键下。
- **v0.1 不做：** 玩家出题模式、AI 解题器、限时模式、音效、在线排行榜和难度选择。
- **资源与署名：** 无。棋子、棋盘、反馈点和颜色盘全部用 HTML 和 CSS。
- **我学到了什么：** 必须先移除位置完全正确的棋子，再统计颜色对，否则重复颜色会被算两次。不可变的猜测行让界面只是“历史 + 当前行”的渲染，比原地修改棋盘简单得多。
- **调参：** 密码长度、颜色数量、猜测上限、反馈评分和状态切换在 `docs/mastermind-core.js`；棋盘渲染、颜色盘输入、最佳成绩、键盘快捷键和浮层在 `docs/mastermind.js`。
