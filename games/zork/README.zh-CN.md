# Zork，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/zork-core.js`](../../docs/zork-core.js)、[`docs/zork.js`](../../docs/zork.js) 和 [`docs/zork.html`](../../docs/zork.html)。可玩版本放在 `docs/`，因为 GitHub Pages 发布的是这个目录。
- **如何运行：** 直接打开 [`docs/zork.html`](../../docs/zork.html)，或者把发布目录跑起来：

  ```bash
  python3 -m http.server 8000 --directory docs
  # 然后打开 http://localhost:8000/zork.html
  ```

- **操作：** 在命令栏输入命令，或使用侧栏按钮。命令包括 `look`、`go north`、`take key`、`use lamp`、`drop lamp`、`inventory`、`help` 和 `restart`。方向可以用 `north/south/east/west/up/down`，也可以用 `n/s/e/w/u/d`。
- **规则：** 探索七个洞穴房间，找到银钥匙、点亮黄铜灯、打开金库门，然后拿走宝石。拿起宝石会触发 8 回合的塌方倒计时。在倒计时归零前回到小径入口。查看、检查背包和请求帮助不会消耗回合。
- **计分：** 成功逃脱得 1000 分，每剩 1 个塌方回合加 100 分，每花 1 回合扣 5 分。最佳最终得分保存在 `localStorage` 的 `wlmg-zork-best` 键下。
- **v0.1 不做：** 通用解析器、NPC、战斗、存档、更大的洞穴、宝石之外的隐藏宝藏、音效和在线分数。
- **资源与署名：** 没有外部资源。房间场景、洞穴地图、宝石、门、灯光和灰尘全部用 canvas 绘制。这是对“房间 + 解析器”冒险循环的一个原创小解释，不是原版游戏地图或文本的复刻。
- **我学到了什么：** 房间是对出口和物品的承诺，而解析器就是界面。清楚的错误提示和短别名，比很长的词汇表更重要。
- **调参：** 房间、出口、物品、塌方回合数和计分公式在 `docs/zork-core.js`；canvas 场景、地图、记录、命令栏、快捷按钮、最佳成绩和结果卡在 `docs/zork.js`。
