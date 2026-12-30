# 救火英雄，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/fire-game-and-watch-core.js`](../../docs/fire-game-and-watch-core.js)、[`docs/fire-game-and-watch.js`](../../docs/fire-game-and-watch.js) 和 [`docs/fire-game-and-watch.html`](../../docs/fire-game-and-watch.html)。可玩版本放在 `docs/`。
- **如何运行：** 打开 [`docs/fire-game-and-watch.html`](../../docs/fire-game-and-watch.html)，或运行 `python3 -m http.server 8000 --directory docs` 后打开 `http://localhost:8000/fire-game-and-watch.html`。
- **操作：** 按住左右方向键或 A/D 滑动蹦床；R 重新开始。触屏按住左或右按钮。
- **规则：** 沿 y=520 滑动 104 像素宽的蹦床（中心限制在 84–636，速度 390 像素/秒）。跳楼者从六扇窗户落向 y=604 的街面。当跳楼者越过蹦床线且 |x − 蹦床中心| ≤ 54 时被接住：普通人 100 分，金色跳楼者 200 分；距中心 12 像素以内为“完美”，额外 +50 分。距离超过 54 像素则漏接，落到 y=604 会损失一条命。你初始有 3 条命，全部失去后结束。每救下一人，下落速度提高（205 + 4.2/次，最高 430 像素/秒）；救下四人后跳楼者会横向漂移（最高 ±22 像素/秒）；生成间隔从 1.5 秒缩短到最低 0.68 秒。最佳得分保存在 `wlmg-fire-best`。
- **v0.1 不包含：** 原版 LCD 段码画面、Game A/Game B 双模式、闹钟/时间显示和蜂鸣音。
- **资源与署名：** 所有画面均为原创 canvas 绘制（夜空与天际线、六窗着火砖楼、动态楼顶火焰、浓烟、发光窗户、挥手挣扎的普通与金色跳楼者、抬着弧形蹦床的两名消防员、消防车、粒子、弹出文字和横幅）。
- **我学到了什么：** 在单轴上同时保留宽接取区和窄完美区，兼顾公平与可选技巧奖励；用像素而不是秒来衡量接取窗口，让加速只压缩判断时间、不缩小视觉目标。
- **调参位置：** 蹦床几何/速度、生成间隔、跳楼者速度/漂移、接取阈值、计分、命数和日志在 `docs/fire-game-and-watch-core.js`；大楼/蹦床/跳楼者画面、HUD、输入、特效、最佳得分和结果卡在 `docs/fire-game-and-watch.js`。
