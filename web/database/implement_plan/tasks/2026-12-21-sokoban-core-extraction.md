# 推箱子规则核心拆分（新关卡编辑器的第 0 步）

日期：2026-12-21

## 背景与已定决定

用户要从零做一个适配游戏的关卡编辑器，先只支持方格推箱子。已确认：

- 编辑器放在单独的私有仓库（不在本仓库，本任务不涉及）。
- 第一版编辑器就支持粘合（glue）和切割（cuts）。
- 画布"画到哪里长到哪里"，保存时裁剪到最小矩形。
- **编辑器与游戏共用同一份推箱子规则代码**：把规则从 `js/ramified_minigames_setup.js` 拆成独立模块。本任务只做这一步。

## 目标

新建 `js/ramified_sokoban_core.js`：一个不依赖 DOM、渲染、动画、音效、存档的纯规则模块。游戏改为调用它，**行为逐字节不变**。

## 要改的文件

- 新建 `js/ramified_sokoban_core.js`（UMD：浏览器 `window.RamifiedSokobanCore`，Worker `globalThis.RamifiedSokobanCore`，Node `module.exports`）。
- `js/ramified_minigames_setup.js`：删去被移走的规则代码，改为调用核心模块。
- `js/ramified_minigames_study_build.js`：让生成的页面和 study engine 正确加载核心模块，并加缓存查询参数。不要手改生成物。
- 如果 AI Worker（`js/ramified_minigames_ai_worker.js`）用 `importScripts` 加载规则，也要先加载核心模块。
- 新建回归测试 `js/ramified_sokoban_core_golden_test.js` 和夹具 `js/fixtures/ramified_sokoban_golden.json`。

## 核心模块应包含

以现有代码为准，搬移而不是重写：

- 曲面拓扑：`surfaceSuccessor` 及其依赖（removed、cuts、glue、方格与六边形）。如果其他小游戏也用 `surfaceSuccessor`，它们也改为调用核心模块，行为不变。
- 推箱子状态：`createSokobanState`、`normalizeSokobanSetup`、`normalizeSokobanDecorations` 等从预设建立初始状态的代码。
- 走一步：`moveSokobanPlayers` 及 `sokoban*Proposal`、`sokobanStepEventFromProposals` 等规则链，包括冰面、海、能量桥、光束、遥控、z 高度、朝向。
- 判定：`sokobanSolved`、`sokobanSetupIssue`。
- 返回的 `events` 结构保持原样，因为动画依赖它。

不包含：绘制（`drawSokoban*`）、动画计划、音效、存档、UI、i18n 文本。

## 约束

1. **先写回归夹具，再动代码。** 第一个提交只加 golden 测试和夹具，用未改动的引擎生成：
   - 对 `presets/ramified_minigames/presets.js` 里所有 Sokoban 条目（含 `sokoban_square`），各用 5 个固定种子跑 300 步随机方向（四个方向，加上引擎支持的其他输入，如有）。
   - 记录每一步之后的状态摘要（players 的 index 和 orientation；boxes 的 index 和 z；能量桥；moves；pushes；winner）以及 events 的 JSON。
   - 第二个提交才做拆分；拆分后 golden 测试必须完全一致。
2. 不得修改任何关卡文件、`presets.js` 顺序或规则行为。
3. 不得修改 `ramified_minigames_classic.html` 和 `archive/`。
4. 核心模块内不得出现 `document`、`window.`（UMD 包装除外）、`localStorage`、`requestAnimationFrame`、音频。
5. `api` 上已有的导出名（如 `moveSokobanPlayers`、`surfaceSuccessor`、`sokobanSolved`、`__test`）保持可用，以免破坏现有测试。
6. 不新增用户可见文字。

## 验收命令（在 `web/database` 下）

```
node js/ramified_sokoban_core_golden_test.js
node js/ramified_minigames_sokoban_test.js
node js/ramified_minigames_setup_test.js
node js/ramified_minigames_light_view_test.js
node js/ramified_minigames_ai_test.js
node js/hex_minigame_test.js
node js/ramified_minigames_study_build.js
node js/ramified_minigames_sokoban_ui_test.js
node js/ramified_minigames_study_ui_test.js
node js/ramified_minigames_i18n_test.js
```

另外：用 Node 单独 `require('./js/ramified_sokoban_core.js')`，不加载任何 DOM 模拟，加载一个方格带粘合的关卡（如 `classic_fans_glue`），走几步并判定胜负，确认不依赖 DOM。

如果某个测试在改动之前就失败，记录在报告里，不要为了让它通过去改规则。

## 报告

写到 `implement_plan/tasks/2026-12-21-sokoban-core-extraction.report.md`，内容包括：

- 搬走了哪些函数；setup.js 减少了多少行；
- 核心模块的公开 API 列表；
- 每条验收命令的结果；
- 改动之前就失败的测试。

## 返工（2026-12-21，第 1 轮）

主会话验收结果：golden 夹具在未改动的 HEAD 代码上独立复现，30000 步一致；Node 验收全部通过；维护页面在真实浏览器里加载正常。剩下的问题：

1. **classic 页面在浏览器里坏了。** `ramified_minigames_classic.html` 只加载 `js/ramified_minigames_setup.js`，没有加载核心，导致 `RamifiedMinigames` 未定义。两个浏览器测试一开始都打开 classic 作对照，所以都失败。在 HEAD 上，`ramified_minigames_study_ui_test.js` 是通过的。
   - **用户已明确同意**：在 classic 页面里、`<script src="js/ramified_minigames_setup.js?...">` 那一行之前，加一行 `<script src="js/ramified_sokoban_core.js?v=20261221-sokoban-core-1"></script>`。除这一行外，classic 页面不做其他改动。
   - 构建脚本把 classic 当模板来读。改完后要确认生成的 `ramified_minigames.html` 里核心模块的 script 标签**只出现一次**，版本号正确，而且 `node js/ramified_minigames_study_build.js --check` 通过。
   - 删除测试里给 classic 临时注入核心的绕法（`Page.addScriptToEvaluateOnNewDocument` 等，在 `ramified_minigames_sokoban_ui_test.js`、`ramified_minigames_study_ui_test.js` 以及其他相关测试里），恢复成原来的加载方式。
2. 删除多余的报告文件 `implement_plan/tasks/2026-12-21-sokoban-core-extraction.md.report.md`，只保留 `…extraction.report.md`，并在其中追加本轮结果。
3. 不要提交。
4. 你的沙箱里起不了浏览器，所以两个浏览器测试由主会话来跑。你只需跑 Node 验收命令和 `--check`。
