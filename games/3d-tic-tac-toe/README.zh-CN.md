# 三维井字棋，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/3d-tic-tac-toe-core.js`](../../docs/3d-tic-tac-toe-core.js)、[`docs/3d-tic-tac-toe.js`](../../docs/3d-tic-tac-toe.js) 和 [`docs/3d-tic-tac-toe.html`](../../docs/3d-tic-tac-toe.html)。可玩版本放在 `docs/`。
- **如何运行：** 打开 [`docs/3d-tic-tac-toe.html`](../../docs/3d-tic-tac-toe.html)，或运行 `python3 -m http.server 8000 --directory docs` 后打开 `http://localhost:8000/3d-tic-tac-toe.html`。
- **操作：** 方向键或 WASD 在当前层移动光标；Q/PageUp 与 E/PageDown 上下换层；回车或空格落子；R 重新开始。可直接点击/触摸格子落子；触屏也可用换层与落 X 按钮。
- **规则：** 你是 X 并先手，棋盘为 4×4×4（64 格，由 13 个标准方向生成 76 条获胜线）。AI 执 O，约 0.4 秒后落子：能立即获胜就获胜，否则封堵你的立即获胜点，再否则按线潜力评分，并用两层检查惩罚会让你下一步立即获胜的走法。四个连线即获胜，得分为 `max(100, 1000 − 40 × 你已落的 X 数)`；填满棋盘平局 250 分；失败 0 分。紧凑战绩按“胜-平-负”显示，在页面会话内保留；单局最佳得分保存在 `wlmg-ttt-best`。
- **v0.1 不包含：** 原版的多种难度、不同棋盘尺寸、可旋转 3D 镜头和音效。
- **资源与署名：** 所有画面均为原创 canvas 绘制（四块层叠倾斜的 4×4 菱形层、竖向引导线、层/上一手标签、光标与获胜高亮、青色 X 与琥珀色 O、粒子、弹出文字和横幅）。
- **我学到了什么：** 一次生成全部 76 条获胜线后，胜负判断、评分和 AI 共享同一张表；层叠等距平面加上从上到下的点击检测，让全部 64 格不用旋转镜头也能看清、点准。
- **调参位置：** 获胜线生成、落子校验、AI 评分、战绩和日志在 `docs/3d-tic-tac-toe-core.js`；投影、点击检测、光标/按键、画面、HUD、最佳得分和结果卡在 `docs/3d-tic-tac-toe.js`。
