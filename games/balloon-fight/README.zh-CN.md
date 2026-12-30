# 气球大战，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/balloon-fight-core.js`](../../docs/balloon-fight-core.js)、[`docs/balloon-fight.js`](../../docs/balloon-fight.js) 和 [`docs/balloon-fight.html`](../../docs/balloon-fight.html)。可玩版本放在 `docs/`。
- **如何运行：** 打开 [`docs/balloon-fight.html`](../../docs/balloon-fight.html)，或运行 `python3 -m http.server 8000 --directory docs` 后打开 `http://localhost:8000/balloon-fight.html`。
- **操作：** 左右方向键或 A/D 漂移；按住空格、上方向键或 W 推进；R 重新开始。触屏按住 ◀/▶ 漂移，按住推进上升。
- **规则：** 三条命清空三波分别有 2、3、4 个对手的气球战士，每条命带 2 个气球。水平加速度 780（最高 230），重力 520，推进 1,150。从上方撞到对手踩爆它 2 个气球中的一个（100 分）并弹开；两个都爆掉后对手坠入水中再得 200 分。被对手从侧面或下方撞到会失去一个气球并被弹开；两个都没了损失一条命。水位每秒上涨 7 单位，从 640 降到最低 500；碰到水损失一条命，重生时水位回退 30 单位。重生在左侧，带 2 个气球和 1.6 秒无敌。三波清空得 500、800、1,200 分；三波全清再加 1,000 分以及每条剩余生命 300 分。最佳得分保存在 `wlmg-balloon-fight-best`。
- **v0.1 不包含：** 原版的双人模式、奖励关、闪电云、旋转地板和音效。
- **资源与署名：** 所有画面均为原创 canvas 绘制（落日天空、云朵、远处飞艇、上涨的动态海面、双气球战士、推进火焰、粒子）。
- **我学到了什么：** 推进是一种节奏而不是按住不放，因为想撞到对手必须松开推进从上方落下；上涨的水位则扮演了每波的短计时器，不需要再加一种敌人。
- **调参位置：** 波次布局、漂浮物理、水位上涨、计分、生命和事件在 `docs/balloon-fight-core.js`；画面、HUD、输入、日志、特效、最佳得分和结果卡在 `docs/balloon-fight.js`。
