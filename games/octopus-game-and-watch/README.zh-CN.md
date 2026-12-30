# 章鱼夺宝，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/octopus-game-and-watch-core.js`](../../docs/octopus-game-and-watch-core.js)、[`docs/octopus-game-and-watch.js`](../../docs/octopus-game-and-watch.js) 和 [`docs/octopus-game-and-watch.html`](../../docs/octopus-game-and-watch.html)。可玩版本放在 `docs/`。
- **如何运行：** 打开 [`docs/octopus-game-and-watch.html`](../../docs/octopus-game-and-watch.html)，或运行 `python3 -m http.server 8000 --directory docs` 后打开 `http://localhost:8000/octopus-game-and-watch.html`。
- **操作：** 方向键或 WASD 四向游动；R 重新开始。触屏按住屏幕上的四个方向按钮。
- **规则：** 在 x 70–650、y 142–562 范围内以 215 像素/秒游动。在 (360, 538) 的宝箱 59 像素范围内触碰即可拿一颗珍珠；宝箱每次最多连续拿三颗，拾取冷却 0.55 秒，你最多携带 3 颗。带着珍珠到达 y ≤ 162 的水面带即可存入，每颗 100 分。三条章鱼触手（长 250 像素、半厚 14 像素）在 y = 214、332、456 处绕移动中心横向扫动；碰到任何一条会损失一条命、丢掉背着全部珍珠、回到 (120, 160) 并获得 1.6 秒无敌。你共有 3 条命；每次成功存珍珠后触手会稍微加快（基础 1.15 + 每颗已存 0.035，最高 2.35）。游戏没有计时，打捞持续到失去所有命。最佳得分保存在 `wlmg-octopus-best`。
- **v0.1 不包含：** 原版 LCD 段码画面、三区章鱼布局、Game A/Game B 闹钟模式和蜂鸣音。
- **资源与署名：** 所有画面均为原创 canvas 绘制（波浪水面、光束、气泡、海床岩石/海草、发光珍珠宝箱、带三条带吸盘波浪触手的紫色章鱼、穿黄潜水服并戴面镜/氧气瓶/珍珠的潜水员、粒子、弹出文字和横幅）。
- **我学到了什么：** 让携带的珍珠只有回到水面才计分，使“带满三颗”变成真正的赌博；正弦扫动的触手则制造出随分数提高而收紧的安全穿越窗口。
- **调参位置：** 边界、速度、宝箱/拾取/上限、触手几何/运动、计分、命数和日志在 `docs/octopus-game-and-watch-core.js`；场景/潜水员/章鱼画面、HUD、输入、特效、最佳得分和结果卡在 `docs/octopus-game-and-watch.js`。
