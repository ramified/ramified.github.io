# 灯光视图推广到其他游戏 · 验收报告（2026-12-20）

## 范围和返工

- 纳入五子棋、围棋、黑白棋、连连看、2048 的方格粘合棋盘。18 个预设通过几何测试：`twisted-torus`、`genus-2`、`half-glued`、`ramified-cover`、`rubik-s-cube-2-2-2`、`rubiks-cube-3x3x3`、`gomoku-tic-tac-toe`、`gomoku-strange-corner`、`gomoku-small-holes`、`gomoku-big-hole`、`reflex-angle`、`wormhole`、`gomoku-m4-15x15`、`trefoil`、`xi`、`three-slits`、`tunnels`、`focus-frame`。另覆盖环面、Klein 瓶、射影平面、随机粘合（4、25 格）。排除无粘合棋盘、六边形棋盘、国际象棋、四子棋、台球、跳棋、Hex（规格范围外）。无因几何失败额外排除的预设。
- 围棋、五子棋初始灯位取最近的四格公共角；避开粘合边、分歧点和缺格，必要时退回格心。单点和拖动保持连续坐标。其余游戏初始灯位规则沿用原实现。
- 排查关灯尺寸问题，设置关闭时棋盘可能仍为 inert，焦点回到设置按钮，导致 `L` 未被快捷键处理。选择灯光视图后在解除 inert 后恢复棋盘焦点。保留真实浏览器 PNG 相等断言，另加关灯状态断言；五游戏三种灯的无头尺寸恢复断言全部通过，真实浏览器修复效果仍待验收。
- 沿用已有灯光选项、灯泡、移灯和复位按钮及中英文文案；未新增按钮或常驻说明。灯位及镜头仍是本机状态。未改规则、预设、归档页，未提交或推送。

## 文件

第一批工作区已有改动：`css/ramified_minigames_study.css`、`js/ramified_minigames_light_view.js`。本轮继续修改 `js/ramified_minigames_setup.js`、`js/ramified_minigames_light_view_test.js`、`js/ramified_minigames_light_view_ui_test.js`、`js/ramified_minigames_study_build.js`，重新生成 `js/ramified_minigames_study_engine.js`、`ramified_minigames.html`（缓存号 `20261220-light-other-games-2`）及更新本报告。

## 测试结果

命令简写为 `node js/ramified_minigames_<名称>.js`。

| 命令 | 结果 |
| --- | --- |
| `study_build`、`study_build --check` | 通过；基线检查也通过 |
| `light_view_test`（及 `--benchmark`） | 基线和返工后通过；原推箱子断言保留，新增空当、缺格、粘合、格心回退、连续坐标，以及五游戏三种灯的关灯尺寸和焦点恢复断言。新增棋盘几何共 26 棋盘、4,987 次射线匹配、最大 9,449 区域，无截断；本轮立方体几何与边界计算中位数 5.18 ms、最大 9.33 ms |
| `setup_test`、`sokoban_test`、`touch_test`、`i18n_test`、`ai_test`、`player_test`、`save_slots_test`、`glue_flap_test`、`sfx_test`、`node js/mosaic_minigame_compatibility_test.js` | 通过 |
| `import_export_test` | 基线及本轮均失败，第 11 行旧 `css/import_export_panel.css` 断言 |
| `light_view_ui_test`、`sokoban_ui_test --study`、`study_ui_test`、`study_startup_ui_test`、`ai_input_ui_test`（仅维护页）、`online_ui_test`、`player_ui_test`、`save_slots_ui_test` | 本轮均启动尝试，沙箱中持续无输出后中止；沙箱外浏览器运行审批请求被拒。主会话返工前推箱子、圆灯及三项 study 浏览器测试已通过；五子棋的 PNG 断言失败后其余游戏尚未完成 |

未直接运行或读取 `archive/` 下的文件；此前报告的归档连连看集成旧预设 ID 失败未复测。经典页专用 `fullscreen_test` 与维护页功能无关，未复测。待真实浏览器核验五游戏 PNG 逐像素相等、边缘棋子及连线、镜像淡化、390 宽度截图（`RAMIFIED_UI_SCREENSHOTS`）和帧耗时。主会话此前圆灯、扇形灯默认镜头中位数分别为 6.05、8.70 ms。

## 第二批可行性

- 国际象棋：可复用纹理，需统一拖拽、升变、棋子朝向与副本命中。
- 四子棋：可复用分区，需核对旋转后的入口、重力方向和落子动画。
- 台球：需验证连续坐标、球杆拖拽、过边球体和瞄准线变换与裁切。
- 六边形棋盘：需推广门端点、分歧点和行走网格到六边形几何，验证轴坐标点击和纹理边缘。
