# 管道梦，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/pipe-dream-core.js`](../../docs/pipe-dream-core.js)、[`docs/pipe-dream.js`](../../docs/pipe-dream.js) 和 [`docs/pipe-dream.html`](../../docs/pipe-dream.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/pipe-dream.html`](../../docs/pipe-dream.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/pipe-dream.html
  ```

- **操作：** 点击或轻触格子放下当前管道。R 旋转当前管道。U 撤销上一块。回车或“开始水流”放水。P 暂停。方向键移动键盘光标，空格在光标处放置。新游戏重置当前关。
- **规则：** 把左边的源头接到右边的排水口。队列显示当前管道和剩余块数。放下第一块后计时开始；时间到会自动放水。有开口没接上时，水流会停在那里。共三关。
- **路线提示：** 源头和排水口都在中间一行。第 1 关主要在中上区域；第 2、3 关会绕更长的路。放错可以在放水前撤销。
- **v0.1 不做：** 三通以上的管道、多个源头、障碍物、关卡编辑器、音效和最佳时间保存。
- **资源与署名：** 没有使用原版游戏的资源。灵感来自 Pipe Mania / Pipe Dream；这里的棋盘、管道、源头、排水口和水流全部用 canvas 绘制。
- **我学到了什么：** 水流不需要流体模拟。每个格子的开口位掩码，加上一次从源头开始的行走，就足够判断连通性。更难的是放置界面：当前管道、旋转、撤销，以及一个在正确时机启动的计时器。
- **调参：** 网格大小、关卡路径、队列、计时、位掩码旋转、放置、撤销、水流检测和胜负在 `docs/pipe-dream-core.js`；绘制、格子点击、预览、键盘/触屏输入、状态栏和浮层在 `docs/pipe-dream.js`。
