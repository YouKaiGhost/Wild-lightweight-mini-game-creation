# 窨井盖，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/manhole-game-and-watch-core.js`](../../docs/manhole-game-and-watch-core.js)、[`docs/manhole-game-and-watch.js`](../../docs/manhole-game-and-watch.js) 和 [`docs/manhole-game-and-watch.html`](../../docs/manhole-game-and-watch.html)。可玩版本放在 `docs/`。
- **如何运行：** 打开 [`docs/manhole-game-and-watch.html`](../../docs/manhole-game-and-watch.html)，或运行 `python3 -m http.server 8000 --directory docs` 后打开 `http://localhost:8000/manhole-game-and-watch.html`。
- **操作：** 按住上/下方向键或 W/S 滑动井盖；R 重新开始。触屏按住上移或下移按钮。
- **规则：** 四条走道位于 y = 190、302、414、526，缺口在 x = 360。井盖以 520 像素/秒在 y = 190 到 526 之间滑动；只有当井盖中心距离该走道高度 26 像素以内时才盖住缺口。行人从随机走道的左右边缘出现并穿过中央缺口；越过 x = 360 时若已盖住则安全通过，否则掉落并损失一条命。走到另一侧离开的行人得 100 分。每通过一人，行人速度提高（108 + 3.1/人，最高 235 像素/秒），生成间隔从 1.35 秒缩短到最低 0.55 秒。你共有三条命；耗尽后值班结束。最佳得分保存在 `wlmg-manhole-best`。
- **v0.1 不包含：** 原版 LCD 段码画面、多层/钢梁布局、Game A/Game B 闹钟模式和蜂鸣音。
- **资源与署名：** 所有画面均为原创 canvas 绘制（城市剪影、路灯、带编号的四条水泥走道、带危险条纹和脉动红色警告的敞开缺口、带网格纹的滑动金属井盖、摆臂行走的彩色行人及通过后的勾选标记、粒子、圆环、弹出文字和横幅）。
- **我学到了什么：** 一个移动井盖守护四条走道，把时机问题变成资源分配；把脉动警告直接画在受威胁的缺口上，能让注意力集中在关键位置。
- **调参位置：** 走道几何、井盖速度/半宽、生成间隔、行人速度、跨越判定、命数、计分和日志在 `docs/manhole-game-and-watch-core.js`；场景/行人/井盖画面、HUD、输入、特效、最佳得分和结果卡在 `docs/manhole-game-and-watch.js`。
