# 炸弹人，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/bomberman-core.js`](../../docs/bomberman-core.js)、[`docs/bomberman.js`](../../docs/bomberman.js) 和 [`docs/bomberman.html`](../../docs/bomberman.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/bomberman.html`](../../docs/bomberman.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/bomberman.html
  ```

- **操作：** 方向键或 WASD 移动一格。空格放炸弹。R 新开一局。触屏使用方向键和放炸弹按钮。
- **规则：** 清掉三波敌人。炸弹有短引信，会向十字方向爆炸，范围两格。火焰撞到钢墙会停，炸掉一块砖，并触发碰到的其他炸弹。碰到敌人或火焰会掉一条命并重置玩家；已炸掉的砖和被击败的敌人不会回来。
- **计分：** 砖块 10 分，敌人 100 分，清空一波再加 100 分。最高分保存在 `localStorage` 的 `wlmg-bomber-best` 键下。
- **v0.1 不做：** 道具、多种炸弹、可破坏钢墙、移动墙、音效和在线排行榜。
- **资源与署名：** 没有使用原版游戏的资源。灵感来自 Hudson Soft 的 Bomberman；这里的竞技场、炸弹、火焰、玩家和敌人全部用 canvas 绘制。
- **我学到了什么：** 炸弹既是墙，也是一个延迟打开的门。连锁爆炸是一次小型图搜索：沿四个方向走，遇到钢墙就停，炸掉一块砖，并递归触发碰到的炸弹。玩家的计划是逃生路线，不是伤害数字。
- **调参：** 竞技场地图、敌人起点、炸弹计时、范围、移动、连锁爆炸、生命和计分在 `docs/bomberman-core.js`；绘制、键盘/触屏输入、最高分、状态栏和浮层在 `docs/bomberman.js`。
