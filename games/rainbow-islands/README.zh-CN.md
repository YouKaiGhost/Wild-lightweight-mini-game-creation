# 彩虹岛，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/rainbow-islands-core.js`](../../docs/rainbow-islands-core.js)、[`docs/rainbow-islands.js`](../../docs/rainbow-islands.js) 和 [`docs/rainbow-islands.html`](../../docs/rainbow-islands.html)。可玩版本放在 `docs/`。
- **如何运行：** 打开 [`docs/rainbow-islands.html`](../../docs/rainbow-islands.html)，或运行 `python3 -m http.server 8000 --directory docs` 后打开 `http://localhost:8000/rainbow-islands.html`。
- **操作：** 左右方向键或 A/D 移动；空格、上方向键或 W 跳跃；X、C 或 K 造彩虹；Z、V、下方向键或 S 放下彩虹；R 重新开始。触屏按住 ◀/▶，点按跳跃、造彩虹或放下彩虹。
- **规则：** 三条命攀爬五层岛屿平台，收集三颗彩虹珠（每颗 400 分）并抵达顶层大门。空中可在脚下造 72 单位长的彩虹踏台（下落时踩上会立刻落地）再跳一次；每块彩虹持续 6.5 秒，站在上面时倒计时暂停，最多 3 块，冷却 0.22 秒。站在实地上时向前造 84 单位长的彩虹桥。站在彩虹上放下后，它以每秒 430 单位坠落，碰到下层第一个平台碎裂，并击倒沿途每只风暴小怪（300 分）。碰到巡逻小怪损失一条命，清空当前彩虹并以 1.5 秒无敌重生。打开大门再加 1,500 分以及每条剩余生命 300 分。最佳得分保存在 `wlmg-rainbow-islands-best`。
- **v0.1 不包含：** 原版的滚动多岛流程、隐藏房间、强化道具、Boss 战和音效。
- **资源与署名：** 所有画面均为原创 canvas 绘制（落日群岛、海面、岛屿平台、风暴小怪、彩虹踏台、彩虹珠、大门、攀爬者、粒子）。
- **我学到了什么：** 当同时只能存在少量平台时，放平台本身就是一个动词；而当落脚点可以放下砸敌人时，它又变成了武器。
- **调参位置：** 平台、物理、彩虹限制、计分、生命和事件在 `docs/rainbow-islands-core.js`；画面、HUD、输入、日志、特效、最佳得分和结果卡在 `docs/rainbow-islands.js`。
