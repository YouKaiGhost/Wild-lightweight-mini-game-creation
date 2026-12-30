# 越野摩托，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/excitebike-core.js`](../../docs/excitebike-core.js)、[`docs/excitebike.js`](../../docs/excitebike.js) 和 [`docs/excitebike.html`](../../docs/excitebike.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/excitebike.html`](../../docs/excitebike.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/excitebike.html
  ```

- **操作：** 上方向键 / W 加速，下方向键 / S 刹车，左右方向键（或 A / D）在空中调整车身。起跳后按住右方向键（或右倾），等车头压低、车身调平再松开。R 新开一局。触屏按住加速或刹车，在空中点左倾 / 右倾。
- **规则：** 在四条泥地坡道上跑两圈。坡顶会把上坡速度交给车身，之后由重力和落地坡度完成剩下的部分。空中用左右倾斜让车身贴近落地坡面；平路落地时按住右倾直到车身水平。落地角度与坡面相差超过约 31 度就会摔车，损失大部分速度并短暂恢复。加速会积累引擎热量，松开油门会降温。热量到 100% 时引擎熄火 1.5 秒。冲过终点线结束比赛并记录时间。
- **计分：** 没有分数，成绩就是完赛时间。最佳时间保存在 `localStorage` 的 `wlmg-excitebike-best` 键下。摔车和过热期间计时不会停。
- **v0.1 不做：** 多赛道、幽灵回放、电脑对手、赛道编辑器、翘头、音效和在线排行榜。
- **资源与署名：** 没有使用原版游戏的资源。灵感来自任天堂的 Excitebike；这里的天空、山丘、赛道、摩托、骑手、尘土和横幅全部用 canvas 绘制。
- **我学到了什么：** 跳跃不需要专门的动画。坡道把向上的速度交给车身，重力负责积分，唯一额外的规则是比较车身角度和落地坡度。热量是反向的同一件事：它让一个按键变成一种节奏。
- **调参：** 赛道控制点、圈数、速度、重力、起跳/落地规则、热量变化和计时在 `docs/excitebike-core.js`；镜头、canvas 绘制、粒子、控制、状态栏、热量条、最佳时间和浮层在 `docs/excitebike.js`。
