# 神秘屋，小号版

[English](README.md) · **中文**

- **状态：** 可玩 · v0.1
- **语言：** HTML、CSS、JavaScript
- **引擎 / 运行时：** 浏览器；无构建步骤
- **源码：** [`docs/mystery-house-core.js`](../../docs/mystery-house-core.js)、[`docs/mystery-house.js`](../../docs/mystery-house.js) 和 [`docs/mystery-house.html`](../../docs/mystery-house.html)。可玩版本放在 `docs/`。
- **如何运行：** 打开 [`docs/mystery-house.html`](../../docs/mystery-house.html)，或运行 `python3 -m http.server 8000 --directory docs` 后打开 `http://localhost:8000/mystery-house.html`。
- **操作：** 在输入框输入双词风格指令并按回车或“执行”，或点击/点按快捷按钮和指认按钮；焦点不在输入框时按 R 开始新案件。指令关键字为英文（LOOK、SEARCH DRAWER、TAKE KEY、GO NORTH 或 N、INVENTORY、MAP、OPEN DOOR、HELP、ACCUSE MILES），快捷按钮和消息会随语言切换中英文。
- **规则：** 探索门厅、客厅、厨房、餐厅、卧室、书房、图书室和地窖八个房间，共有 40 回合。LOOK、INVENTORY、MAP、HELP 免费；其他指令（包括失败的移动、错误指认和无法识别的指令）都消耗 1 回合。SEARCH <家具> 只把藏着的物品找出来，不加分；TAKE <物品> 才把物品放进包里并加对应分数。物品分值：折叠纸条 15、黄铜钥匙 20、油灯 20、女仆的信 25、金袖扣 25、皮面账本 50、报纸剪报 20、带污渍的手套 30（合计 205 分，其中六件是线索）。客厅通往书房的门需要黄铜钥匙（OPEN DOOR、USE KEY，或带着钥匙向北走会自动开锁）；门厅通往地窖的楼梯需要油灯。要获胜，必须带着皮面账本指认凶手：ACCUSE MILES、UNMASK MILES 或 ACCUSE BUTLER。获胜加 500 分，并每剩 1 回合再加 25 分；指认错误会得到不在场证明并浪费 1 回合。回合耗尽立即失败。最佳得分保存在 `wlmg-mystery-house-best`。
- **v0.1 不包含：** 原版的精确房间、插图、解析词汇、多重凶案和音效。
- **资源与署名：** 八个房间的原创 canvas 画面（月光窗、墙纸、护墙板、透视地板，以及楼梯、壁炉、落地钟、肖像画、炉灶、餐桌、橱柜、四柱床、衣柜、绿台灯、地球仪、书架、梯子、酒架、木箱等家具，加上搜查闪光和物品光点），另有 CSS 指令框、快捷按钮、嫌疑人按钮、图例和卡片样式。
- **我学到了什么：** 带规范 id 的迷你别名表解析器让同一份游戏状态支持双语；把“搜查（发现）”和“拿取（得分）”分开，则让回合预算真正有分量，快速破案和搜遍线索会争夺最高分。
- **调参位置：** 房间图、物品/分值、可搜查家具、回合上限、指认规则、计分和消息在 `docs/mystery-house-core.js`；房间插图、HUD、日志渲染、快捷按钮、输入、特效、最佳得分和结果卡在 `docs/mystery-house.js`。
