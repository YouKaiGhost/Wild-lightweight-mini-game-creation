# 银行恐慌，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/bank-panic-core.js`](../../docs/bank-panic-core.js)、[`docs/bank-panic.js`](../../docs/bank-panic.js) 和 [`docs/bank-panic.html`](../../docs/bank-panic.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个文件夹。
- **如何运行：** 直接打开 [`docs/bank-panic.html`](../../docs/bank-panic.html)，或者启动一个本地静态服务器：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/bank-panic.html
  ```

- **操作：** 用左右键或 A/D 在三扇门之间移动。按空格射击面前的门。R 重新开始。触屏时点左右和“射击”。
- **规则：** 在强盗计时结束前射倒他们；射中顾客会损失一条命。每关的门会开得更快。三个阶段完成强盗指标。三条命。
- **计分：** 一个强盗 100 分，安全离开的顾客加 25 分。完成一个阶段加 400 × 阶段号。完成三个阶段再加 1,800 + 剩余生命 × 250。最佳最终得分保存在 `localStorage` 的 `wlmg-bank-panic-best` 里。
- **v0.1 不包含：** 原版的门时机、侧滚逃跑、奖励关、音效、双人模式和在线排行榜。三个阶段共用同一个三门画廊，只是门开得更快。
- **资源与署名：** 没有外部资源。酒馆墙面、门、警长、强盗、顾客、枪口火光、粒子和横幅都画在 canvas 上。这是对“三门目标画廊”玩法的一次原创小号演绎。
- **我学到了什么：** 识别才是技巧。射击是瞬间的，真正考验的是决定射谁，射错一个目标就损失一条命。另一条经验是三扇门形成扫视：一扇门是反应；三扇门是路线，玩家一直在决定哪扇门可以等。
- **调参位置：** 门的时机和强盗概率、指标、生命和计分在 `docs/bank-panic-core.js`；画面、HUD、触屏方向键、日志、特效、最佳得分和结果卡在 `docs/bank-panic.js`。
