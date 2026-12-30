# 电梯行动，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/elevator-action-core.js`](../../docs/elevator-action-core.js)、[`docs/elevator-action.js`](../../docs/elevator-action.js) 和 [`docs/elevator-action.html`](../../docs/elevator-action.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个文件夹。
- **如何运行：** 直接打开 [`docs/elevator-action.html`](../../docs/elevator-action.html)，或者启动一个本地静态服务器：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/elevator-action.html
  ```

- **操作：** 用左右键或 A/D 移动。站在电梯井旁按上/下换楼层。按空格朝面朝方向射击。R 重新开始。触屏时按住左右，在电梯处点上/下，点“射击”。
- **规则：** 收集大楼里的所有文件。文件全部到手后，左下角的出口会打开。敌方特工在楼层巡逻并水平射击；中弹会损失三条命中的一条。玩家子弹可以打倒特工。通过三栋大楼。
- **计分：** 一份文件 100 分，打倒一名特工 250 分。通过一栋大楼加 500 × 楼号。完成第三栋再加 1,500 + 剩余生命 × 250。最佳最终得分保存在 `localStorage` 的 `wlmg-elevator-action-best` 里。
- **v0.1 不包含：** 原版街机的精确电梯、门、蹲伏、音效、奖励道具和双人模式。三栋大楼共用同一个三层电梯塔，只是文件更多、特工更多。
- **资源与署名：** 没有外部资源。大楼、楼层、电梯井、电梯厢、文件、间谍、特工、子弹、出口、粒子和横幅都画在 canvas 上。这是对“电梯路线和火力下收集文件”玩法的一次原创小号演绎。
- **我学到了什么：** 电梯是一扇能站进去的门：换楼层既是路线选择也是一次暂停，给玩家一条离开危险楼层却不离开大楼的路。文件让大楼变成清单，出口又把清单变成最后一次下行。
- **调参位置：** 大楼布局、文件数量、特工数量和速度、玩家与子弹速度、电梯时机、生命和计分在 `docs/elevator-action-core.js`；画面、大楼绘制、HUD、触屏操作、日志、特效、最佳得分和结果卡在 `docs/elevator-action.js`。
