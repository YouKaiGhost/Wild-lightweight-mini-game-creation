# 马戏团查理，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/circus-charlie-core.js`](../../docs/circus-charlie-core.js)、[`docs/circus-charlie.js`](../../docs/circus-charlie.js) 和 [`docs/circus-charlie.html`](../../docs/circus-charlie.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个文件夹。
- **如何运行：** 直接打开 [`docs/circus-charlie.html`](../../docs/circus-charlie.html)，或者启动一个本地静态服务器：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/circus-charlie.html
  ```

- **操作：** 当移动的标记在绿色目标区内时按空格或回车。R 重新开始。触屏时点大按钮“点我！”。
- **规则：** 六个项目一个比一个快，目标区也越来越窄。命中会得分并进入下一项；失误会损失三条命中的一条，并重做当前项目。完成全部六项即可结束演出。
- **计分：** 每个项目基础 300 分，再按准确度最多加 200 分。完成六项再加 1,500 + 剩余生命 × 300。最佳最终得分保存在 `localStorage` 的 `wlmg-circus-charlie-best` 里。
- **v0.1 不包含：** 原版的六个横版平台关卡、跳跃操作、音效、奖励命和双人模式。六个项目共用一个时机条，只是速度、目标大小和画面不同。
- **资源与署名：** 没有外部资源。帐篷、观众、查理、狮子、钢丝、蹦床、杂耍球、火圈、大炮、粒子特效和横幅都画在 canvas 上。这是对“单键马戏时机循环”的一次原创小号演绎。
- **我学到了什么：** 当速度、目标大小和舞台变化而操作不变时，一个按键可以撑起六个项目。失误不应该抹掉项目：损失一条命并重做当前特技，能让玩家先读懂新速度。
- **调参位置：** 项目速度、目标宽度、生命和计分在 `docs/circus-charlie-core.js`；画面、时机条、HUD、触屏按钮、日志、特效、最佳得分和结果卡在 `docs/circus-charlie.js`。
