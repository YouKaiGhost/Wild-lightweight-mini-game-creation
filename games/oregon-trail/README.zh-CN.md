# 俄勒冈之旅，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/oregon-trail-core.js`](../../docs/oregon-trail-core.js)、[`docs/oregon-trail.js`](../../docs/oregon-trail.js) 和 [`docs/oregon-trail.html`](../../docs/oregon-trail.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/oregon-trail.html`](../../docs/oregon-trail.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/oregon-trail.html
  ```

- **操作：** 选择节奏和口粮，然后赶路、休息或打猎。事件出现时，选择一个应对方式。键盘：T 赶路、E 休息、H 打猎、1–3 选择事件选项、R 新旅程。
- **规则：** 在 130 天内走完 2000 英里。每个赶路日都会消耗食物、增加距离，并根据节奏和口粮改变健康。慢一些更安全，快一些走得更远但会消耗健康。休息可以恢复健康。打猎能补充食物，但会花掉一天并消耗一点健康。事件会提供一个带代价的选择。健康或天数耗尽时旅程结束；抵达俄勒冈城则获胜。
- **计分：** 距离、剩余健康和剩余食物都会计入最终得分。走完全程还会获得一笔完成奖励和时间奖励。最佳最终得分保存在 `localStorage` 的 `wlmg-oregon-trail-best` 键下。
- **v0.1 不做：** 商店、马车库存、过河小游戏、队员姓名、疾病、需要谨慎处理历史语境的印第安人遭遇、音效和在线分数。
- **资源与署名：** 没有外部资源。草原、山脉、堡垒、烟囱岩、河流、马车、牛群、俄勒冈城和地标条全部用 canvas 绘制。这是对资源旅程循环的一个原创小解释。
- **我学到了什么：** 一天是一组交换关系；当一个随机事件被写成带选择和记录的小场景时，它会比单纯的数值修正有趣得多。
- **调参：** 距离、天数、队伍人数、食物、健康、节奏、口粮、事件概率、事件效果和计分在 `docs/oregon-trail-core.js`；canvas 绘制、状态栏、控制、事件卡、记录、最佳成绩和浮层在 `docs/oregon-trail.js`。
