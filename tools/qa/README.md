# QA Tooling — Wild 小游戏工坊

本目录收纳仓库的 QA 工具链：38 个核心逻辑测试（Node，零第三方依赖）与站点审计/宽度扫描/i18n 审计脚本（Python + Playwright）。

This directory contains the repository's QA tooling: 38 core-logic tests (Node, no third-party dependencies) and site audit / width-sweep / i18n audit scripts (Python + Playwright).

- 入库时间：2027-01-01，分支 `chore/qa-tooling-bootstrap`
- 边界：**纯开发工具**。脚本只读取 `docs/` 与本地静态站点，不修改任何游戏文件；本 PR 不包含玩法或视觉改动，`docs/` 零改动。
- 历史来源：这些脚本原先只存在于工作站的 `/tmp/opencode`（易失），本次参数化后入库。测试断言与审计逻辑均未改动，只改了路径/配置解析。

---

## 1. 目录结构

```text
tools/qa/
├── README.md                  # 本文件
├── .gitignore                 # 忽略 pycache、截图、日志、pwlib、字典快照、归档包等
├── run_core_tests.mjs         # 38 个核心测试的一键 runner（Node 内置模块，无需 npm install）
├── run_core_tests.sh          # 对 run_core_tests.mjs 的 bash 薄封装
├── core/                      # 38 个 test_*_core.js（CommonJS，断言与历史版本一致）
└── audit/                     # Python 审计/扫描脚本
    ├── sweep_all_widths.py        # 201 页 × 8 宽度，逐页逐宽度 reload（慢，历史上只打印 FAIL）
    ├── sweep_all_widths_fast.py   # 每页只加载一次再切宽度（快；有失败时 exit 1）
    ├── audit_site_typography.py  # 计算样式采集 + 文本溢出线索（默认 390×844 移动视口）
    ├── audit_i18n_split.py       # #351 拆分后的 per-page i18n bundle 键对齐/绑定审计
    ├── audit_i18n_full.py        # 基于完整合并字典快照的 i18n 审计（需要 i18n_full.json）
    └── game_tools.py             # 历史一次性维护工具（含写操作与历史锚点，复用前必须人工审阅）
```

---

## 2. 依赖

| 依赖 | 版本/路径 | 说明 |
|---|---|---|
| Node.js | 24（入库验证使用 v24.22.0；runner 仅用内置模块，Node ≥ 18 应可运行，未在更低版本验证） | 跑 `core/` 测试与 runner |
| Python | 3（入库验证使用 3.13.5） | 跑 `audit/` 脚本 |
| Playwright（Python） | `1.66.1` | 审计/扫描脚本依赖 |
| Chromium | 默认 `/usr/bin/chromium`；或 `playwright install chromium` 安装的自带版本 | 无头浏览器 |

### 2.1 准备 Playwright（二选一）

**方式 A：使用工作站已有的本地依赖包（本机历史方式）**

`pwlib/`（约 170 MB）是 Playwright 1.66.1 的本地依赖目录，**不入库**。运行 Python 脚本时通过 `PYTHONPATH` 引用：

```bash
export PYTHONPATH=/tmp/opencode/pwlib
# 浏览器使用系统 /usr/bin/chromium（脚本默认值）
```

**方式 B：干净环境自行安装**

```bash
python3 -m pip install playwright==1.66.1
python3 -m playwright install chromium
```

脚本启动浏览器时：若 `WILD_CHROMIUM`（默认 `/usr/bin/chromium`）路径存在则使用它；否则回退到 Playwright 自带 Chromium（因此方式 B 下通常无需额外设置）。

---

## 3. 启动本地站点

审计与扫描默认访问 `http://127.0.0.1:8000/`，站点根目录是仓库的 `docs/`（GitHub Pages 发布目录）。

```bash
# 在仓库根目录执行
python3 -m http.server 8000 --directory docs
```

然后浏览器打开 <http://127.0.0.1:8000/>。

> 工作站备注（2027-01-01）：8000 端口已有一个服务 `docs/` 的进程在运行（工作目录即 `docs/`），**不要重复启动第二个 8000**；8001 端口是 #351 之前的旧备份预览，与本工具链无关，不要改动或关闭。

---

## 4. 运行核心逻辑测试（38 个）

在**任意工作目录**下都可以运行——runner 与每个测试会按自身位置推导仓库根（`tools/qa/core` 向上三级），也可用 `WILD_REPO_ROOT` 覆盖。

```bash
# 全量 38 个（推荐）
node tools/qa/run_core_tests.mjs
# 等价的 bash 封装
bash tools/qa/run_core_tests.sh

# 查看每个测试的完整输出
node tools/qa/run_core_tests.mjs --verbose

# 只跑文件名包含关键字的测试（可多个关键字，OR 匹配）
node tools/qa/run_core_tests.mjs antarctic battle

# 把完整汇总同时写入日志文件
node tools/qa/run_core_tests.mjs --log /tmp/wild-core-tests.log

# 直接运行单个测试文件也可以
node tools/qa/core/test_ttt_core.js
```

预期结尾输出：

```text
----------------------------------------
SUMMARY files=38 passed=38 failed=0 ok-lines=285 elapsed=14.2s
CORE TESTS: 38/38 passed in 14.2s
```

退出码约定：

- `0`：全部通过；
- `1`：存在失败的测试文件（断言抛错/非零退出/超时）；
- `2`：没有找到任何匹配的测试文件。

每个测试在独立 Node 子进程中运行，互不污染全局状态；单个文件超时为 120 秒。`ok-lines` 是输出中以 `ok ` 开头的行数（仅部分测试使用 `ok()` 小框架，因此它是参考计数；通过判定以文件退出码为准，38 个文件即 38 个测试套件）。

### 覆盖仓库根

```bash
WILD_REPO_ROOT=/absolute/path/to/Wild-lightweight-mini-game-creation \
  node tools/qa/run_core_tests.mjs
```

runner 会把 `WILD_REPO_ROOT` 导出给每个子测试；测试内部同样支持该变量。

---

## 5. 宽度扫描（溢出 / JS 错误）

扫描 `docs/*.html` 在多个宽度下的横向溢出（`scrollWidth > innerWidth + 1`）与页面 JS 错误。默认 8 个宽度：`320, 390, 480, 720, 801, 980, 1280, 1440`。

```bash
export PYTHONPATH=/tmp/opencode/pwlib   # 方式 B 安装后不需要

# 推荐：fast 版（每页加载一次再切宽度；有失败时 exit 1），全量 201 页 × 8 宽度
python3 tools/qa/audit/sweep_all_widths_fast.py

# 原始版（每个宽度重新 goto，更慢；保留历史行为：只打印 FAIL，进程始终 exit 0）
python3 tools/qa/audit/sweep_all_widths.py
```

输出形如：

```text
PAGES 201 WIDTHS 8 CHECKS 1608 FAILURES 0 ELAPSED ...s
```

### 小样本冒烟（验证参数化/环境可用，2–3 个页面或宽度）

```bash
# 指定 2 个页面 × 2 个宽度
WILD_PAGES="index.html,pong.html" WILD_WIDTHS="320,1280" \
  python3 tools/qa/audit/sweep_all_widths_fast.py

# 或按文件名排序只取前 N 页、只跑一个宽度
WILD_MAX_PAGES=3 WILD_WIDTHS=390 \
  python3 tools/qa/audit/sweep_all_widths_fast.py
```

`WILD_PAGES` 中的文件名必须是 `docs/` 下真实存在的 `*.html`（如 `index.html`、`games.html`、`pong.html`）；拼写错误会在 stderr 给出 `WARNING`。

---

## 6. 排版审计

在 390×844 移动视口下逐页采集关键选择器的计算样式（字号、行高、字重、对齐、外边距等）并收集文本溢出线索，最后按选择器汇总。

```bash
export PYTHONPATH=/tmp/opencode/pwlib

# 全量 201 页
python3 tools/qa/audit/audit_site_typography.py

# 小样本
WILD_MAX_PAGES=3 python3 tools/qa/audit/audit_site_typography.py
```

输出末尾的 `=== overflow pages N` 为存在文本溢出线索的页面数（线索仅供人工复核，不等同于失败）。该脚本历史上不设非零退出码。

---

## 7. i18n 审计

### 7.1 拆分 bundle 审计（当前结构，开箱可跑）

对应 #351 之后的结构：每页一个 `docs/i18n-<page>.js` bundle。脚本解析 bundle 键、加载页面、切换 EN/ZH，检查缺失键、未绑定的 `data-i18n*`、console/page 错误与 4xx/5xx 响应；有失败时 exit 1。

```bash
export PYTHONPATH=/tmp/opencode/pwlib

# 全量（历史耗时约 113 秒，201 页 0 失败）
python3 tools/qa/audit/audit_i18n_split.py

# 小样本
WILD_MAX_PAGES=2 python3 tools/qa/audit/audit_i18n_split.py
```

### 7.2 完整字典审计（需要字典快照，默认不入库）

`audit_i18n_full.py` 除了 bundle 检查，还会用完整合并字典的键集检测渲染文本中泄漏的原始键名，因此需要一个 `i18n_full.json` 快照，格式：

```json
{ "en": { "key": "value" }, "zh": { "key": "值" } }
```

该文件是生成物（约 1.9 MB），**不提交到 git**（已在 `.gitignore`）。脚本按以下顺序寻找：

1. 环境变量 `WILD_I18N_FULL_JSON` 指定的路径（显式指定但文件不存在会直接报错退出）；
2. `tools/qa/audit/i18n_full.json`；
3. 工作站历史路径 `/tmp/opencode/i18n_full.json`（仅原机器）。

```bash
# 例如在原工作站上直接用历史快照
WILD_I18N_FULL_JSON=/tmp/opencode/i18n_full.json \
  python3 tools/qa/audit/audit_i18n_full.py

# 小样本
WILD_I18N_FULL_JSON=/tmp/opencode/i18n_full.json WILD_MAX_PAGES=1 \
  python3 tools/qa/audit/audit_i18n_full.py
```

如需在新环境重新生成快照，可直接从当前 `docs/` 字典合并（2027-01-01 验证：当前仓库合并结果与历史快照键集完全一致，均为 14,714 个键）。在**仓库根目录**执行：

```bash
python3 - <<'PY'
import json, sys
sys.path.insert(0, 'tools/qa/audit')
import game_tools
en, zh = game_tools.parse_i18n()
out = 'tools/qa/audit/i18n_full.json'
json.dump({'en': en, 'zh': zh}, open(out, 'w'), ensure_ascii=False)
print('wrote', out, len(en), len(zh))
PY
```

---

## 8. `game_tools.py` 使用警告

`audit/game_tools.py` 是 200 款游戏批量生产时期的**历史一次性维护工具**，不是只读审计脚本：

- 包含写操作：`insert_i18n()` 会改写 `docs/i18n.js`，`gen_html()` / `integrate_site()` 会生成并接入新游戏页面；
- 含历史锚点（例如写死的 `'tron.kicker'` 插入标记、#351 前后的文件布局假设），后续重构后这些锚点可能已不存在；
- **复用任何变更类函数前，必须对照当前仓库人工逐行审阅并在干净分支上试跑。**

该文件没有 `if __name__ == '__main__'` 入口，被 import 时不会执行写操作；只读辅助 `parse_i18n()`（合并 `docs/i18n.js` 与全部 `i18n-*.js`）与 `validate()` 仍可作为参考。

---

## 9. 环境变量速查

| 变量 | 适用脚本 | 默认值 | 作用 |
|---|---|---|---|
| `WILD_REPO_ROOT` | runner、全部 Python 脚本、`core/` 测试 | 按文件位置推导的仓库根 | 覆盖仓库根目录（其下应有 `docs/`） |
| `WILD_BASE_URL` | 全部 audit 脚本 | `http://127.0.0.1:8000/` | 本地站点地址 |
| `WILD_CHROMIUM` | 全部 audit 脚本 | `/usr/bin/chromium` | Chromium 可执行文件；路径不存在时回退 Playwright 自带浏览器 |
| `WILD_WIDTHS` | 两个 sweep 脚本 | `320,390,480,720,801,980,1280,1440` | 逗号分隔的视口宽度列表 |
| `WILD_PAGES` | sweep / typography / i18n 脚本 | 空（全部 `docs/*.html`） | 逗号分隔的页面文件名白名单 |
| `WILD_MAX_PAGES` | sweep / typography / i18n 脚本 | 空（不限制） | 只取排序后的前 N 页（小样本冒烟） |
| `WILD_I18N_FULL_JSON` | `audit_i18n_full.py` | 见 7.2 的查找顺序 | 合并字典快照路径 |
| `WILD_SITE_URL` | `game_tools.py` | 线上 Pages 地址 | 历史工具内使用的站点 URL |

---

## 10. 入库验证记录（2027-01-01，分支 `chore/qa-tooling-bootstrap`）

以下命令均在该分支实际执行，完整日志保存在任务工作区证据目录（不入库）：

1. **核心测试（新位置、从 `/` 目录启动以证明路径自推导）**
   `node tools/qa/run_core_tests.mjs` → `SUMMARY files=38 passed=38 failed=0 ok-lines=285 elapsed=14.2s`，`CORE TESTS: 38/38 passed`，退出码 0。
2. **失败退出码**：临时夹具（1 通过 + 1 抛错）runner 返回 1；无匹配过滤返回 2；`WILD_REPO_ROOT` 指向不存在目录时测试如预期失败，证明覆盖变量生效。
3. **排版审计小样本**：`WILD_MAX_PAGES=3 ... audit_site_typography.py` → 正常输出计算样式汇总，`=== overflow pages 0`，退出码 0。
4. **宽度扫描小样本**：`WILD_PAGES="index.html,pong.html" WILD_WIDTHS="320,1280" ... sweep_all_widths_fast.py` → `PAGES 2 WIDTHS 2 CHECKS 4 FAILURES 0`，退出码 0；原始版 sweep 单页单宽度同样跑通。
5. **i18n 审计小样本**：`audit_i18n_split.py`（2 页）→ `AUDIT pages 2 failures 0`；`audit_i18n_full.py`（1 页，使用 `/tmp/opencode/i18n_full.json` 回退）→ `AUDIT pages 1 failures 0`。
6. **测试断言零改动证明**：38 个文件经统一 codemod 转换（仅替换路径字面量并加头部），转换后反向还原路径并与 `/tmp/opencode` 原件逐字节比对，38/38 一致。
7. **历史全量基线（来自 2026-12-31 #352 时期日志，非本次重跑）**：201 页 × 8 宽度 = 1,608 项检查 0 失败；`audit_i18n_split.py` 与 `audit_i18n_full.py` 均为 201 页 0 失败。

---

## 11. 后续建议

- 接入 GitHub Actions（后续任务 T6）：PR 上运行 `run_core_tests.mjs`（无需浏览器，秒级）；Playwright 宽度/i18n 扫描作为手动触发或夜间任务。
- 全量宽度扫描耗时参考（历史值，随机器负载变化）：fast 版约 216 秒，原始版约 651 秒。
- 若新增游戏并添加 `test_<slug>_core.js`，放入 `core/` 后 runner 会自动发现（文件名需匹配 `test_*_core.js`）；测试内引用 core 文件请使用 `path.join(REPO_ROOT, 'docs/<slug>-core.js')` 模式。
