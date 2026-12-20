# 推箱子「圆形灯」

状态：已实现，已验收，未提交。前置：`2026-12-20-sokoban-light-view.md`（下称「原规格」）的两轮改动已在提交 96ff5dc 中，本任务在其上增量修改。

草图：`implement_plan/ui_review_screens/2026-12-20-circle-light/curling-on-cube-circle-warm.png`（以它为外观基准；草图没有画分歧点标记）。

## 1. 目标

在「棋盘视图」里增加第四个选项「圆形灯」：以灯为圆心照亮一个圆，圆停在第一个分歧点。圆内显示穿过粘合边看到的连续画面，圆外是调暗的普通棋盘。适用关卡与扇形灯相同：有粘合边的方格推箱子关卡。

## 2. 用户看到的行为

1. **选项**，顺序如下。圆形灯只有一种样子，不分「区分 / 无差别」。

   | value | English | 中文 |
   |---|---|---|
   | `usual` | 不变 | 不变 |
   | `light-distinct` | fan light: dim copies | 扇形灯：区分副本 |
   | `light-seamless` | fan light: identical copies | 扇形灯：无差别 |
   | `light-circle` | round light | 圆形灯 |

2. **圆内**：副本与真实棋盘一样全彩，不褪色、不变暗；盖住那里的普通棋盘。叠一层暖光。粘合边用配对颜色画出，线型同「区分副本」。不会有灯光边界线。
3. **圆外**：普通棋盘（含粘合箭头、人、箱子）整体调暗，画布空白处一起调暗。仍要看得清，能正常走棋。
4. **圆周**：清晰的深色细线，带浅色描边，不做渐变模糊。
5. **分歧点标记**：在圆周碰到的每个分歧点上画一个小圆点，说明圆为什么停在这里。没有文字。
6. **没有分歧点的关卡**（`cross`）：圆铺满整个画面，没有圆周、标记和变暗。
7. **操作全部沿用**：灯泡按钮和 `L` 开关灯、移动灯、Ctrl+滚轮和双指缩放、平移、复位视图、走棋动画、选项持久化。拖灯时圆实时变化。三种灯共用同一关的灯位和镜头。关灯后与普通视图逐像素相同。

## 3. 几何定义

- **分歧点**：粘合边的端点，且从它两侧紧邻经过的光线，越过它之后落在不同副本或不同位置。普通墙、棋盘外边缘不算；两侧结果一致的端点也不算（例如环面的角）。
- **半径 R**：灯到最近分歧点的展开距离。等价于 `buildBoundaries().radial` 各线段起点 `a` 到灯的最小距离。
- **R 只由灯位和关卡决定**，不随缩放、平移、窗口大小而变；分歧点在画面外时也要算对。

在 `js/ramified_minigames_light_view.js` 新增并导出：

```
lightCircle(doors, light, reach) -> {radius, corners}
```

- `reach` 是灯到可见画布最远角的距离。以灯为中心取边长 2H 的正方形，H 从 2 开始每次加倍，调用 `buildRegions` 和 `buildBoundaries`；只采信距离 ≤ H 的起点。找到即停，H ≥ `reach` 仍没有则返回 `{radius: Infinity, corners: []}`。
- 固定用 `pixelsPerUnit = 60`，不要传当前镜头的值，否则 R 会随缩放变化。
- `corners`：到灯的距离与 R 相差不超过 1e-3 的所有起点，去重。
- 不要一开始就用很大的范围：`curling-on-cube` 在 H=30 时单次约 150 ms。

灯放在格子中心时的参考值（已实测，单位为格，保留两位）：

| 关卡 | 初始灯位 | 最小 | 中位数 | 最大 |
|---|---|---|---|---|
| classic-fans-glue | 0.71 | 0.71 | 1.58 | 2.55 |
| cross | 无限 | 无限 | 无限 | 无限 |
| curling | 5.15 | 0.71 | 2.12 | 6.04 |
| curling-on-cube | 1.58 | 0.71 | 1.58 | 2.12 |
| loop | 2.55 | 0.71 | 1.58 | 2.55 |
| orbox-b-glued | 1.58 | 0.71 | 3.81 | 9.62 |
| pedestrian | 0.71 | 0.71 | 0.71 | 2.12 |
| remote-rotate | 0.71 | 0.71 | 2.92 | 6.52 |

## 4. 实现

### 4.1 绘制（`js/ramified_minigames_setup.js`）

`normalizeLightViewMode()`、`syncWrappedViewUi()` 加入 `light-circle`。`drawLightCover()` 在该模式下按以下顺序绘制：

1. 用现有镜头画一遍普通棋盘（取自已画好的 `board` 纹理或 `drawFundamentalBoard`），空白处填 `#fffdf8`。
2. 全画布盖 `rgba(38,30,20,.27)`。
3. 裁切到圆内，按「无差别」的方式画各副本。
4. 圆内叠暖光：`multiply`，以灯为圆心的径向渐变，`0` 处 `rgba(255,205,80,.55)`、`.45` 处 `rgba(255,222,130,.32)`、`1` 处 `rgba(255,236,180,.14)`。
5. 圆内画粘合边，线宽、描边和配对颜色沿用「区分副本」的最上层，不分层变淡。
6. 圆周：先浅色 `#fffdf8`，后深色 `#1a1612`，线宽以 CSS 像素计，约 4 和 2，不随缩放变粗。
7. 分歧点：半径约 4 CSS 像素的实心点，`#1a1612`，带浅色描边。
8. 反馈动画和灯泡照旧画在最上面。

注意：

- 现有的副本绘制依赖在**透明底**上用 `lighter` 合成，不能直接画在第 1、2 步的结果上。先画到离屏画布，再裁切贴回。离屏画布要复用，不要每帧新建。
- 圆完全盖住画布，或 `radius` 为 `Infinity` 时，跳过第 1、2、6、7 步；暖光渐变半径改用 `reach`。
- 该模式的 `buildRegions` 范围取圆的外接正方形与可见画布的交集，圆小时可明显省时间。
- 圆内不需要灯光边界。给 `buildBoundaries` 加一个只算粘合边的方式供它使用，跳过 `radialBoundaries`；扇形灯行为不变。
- `lightCircle` 的结果按灯位缓存。走棋、平移和缩放不应重算，除非 `reach` 变大且此前结果为 `Infinity`。
- 第 1 步的普通棋盘在默认镜头下必须与普通视图对齐，切换视图时真实棋盘不跳动。

`__test` 增加 `getLightCircle()`，返回 `{radius, corners}`，非圆形灯时返回 `null`。

### 4.2 页面与文案

- 标记改动写在 `js/ramified_minigames_study_build.js`，不手改生成文件。
- 改 `lightView.distinct`、`lightView.seamless`，新增 `lightView.circle`，中英文同时写，并同步代码里的英文后备文案。
- 更新 `ramified_minigames.html` 中 locales、light view 和相关脚本的缓存号（经由构建脚本）。
- 不新增按钮、说明文字或设置行。

## 5. 测试

### 5.1 几何（`js/ramified_minigames_light_view_test.js`）

- 上表 8 个关卡的初始灯位、最小、中位数、最大值，误差 0.01。
- `cross` 的任意灯位都是 `Infinity`。
- 同一灯位用不同 `reach`（都大于 R）得到相同的 R 和 `corners`。
- 灯位加 1e-8 量级的偏移，R 的变化不超过 1e-5。
- **独立验证 R**，只用 `traceLight`，不用 `buildBoundaries`。在半径 0.999R 的圆上密集取角，相邻两点的 `T` 要么相同，要么两点连线恰好穿过某扇门的像且 `T' = T∘M`。在每个 `corners` 点的同一方向、距离 1.001R 处，两侧至少有一处不满足该条件。只比较 `T' = T∘M` 而不检查穿门是不够的：一侧穿门、一侧落在棋盘外也会误判为连续。

### 5.2 真实浏览器（`js/ramified_minigames_light_view_ui_test.js`）

- 四个选项的值和顺序；选择后刷新页面仍保留；切换到英文和中文时文案正确。
- 圆外像素等于普通视图对应像素按 27% 调暗的结果（容差 3，避开圆周和标记）。
- 圆内取样点按 `traceLight` 对应到普通视图的像素，考虑暖光后一致；`curling-on-cube` 和 `classic-fans-glue` 各一组，灯靠近粘合边。
- 缩放和平移后 `getLightCircle().radius` 不变；拖灯时变化。
- `cross`：没有圆周和变暗。
- 关灯后与普通视图逐像素相同；再开灯恢复原灯位。
- 切到扇形灯后，画面与没有本次改动时一致（现有断言全部保留，不放宽）。
- 走棋穿过粘合边，人和箱子在圆内外都正确显示。

**性能**：`curling-on-cube` 默认镜头、1280×900 下连续放灯，`render()` 中位数低于 16 ms。再记录镜头缩到最小时的中位数，写进报告。

**截图**：`RAMIFIED_UI_SCREENSHOTS=<仓库>/implement_plan/ui_review_screens/2026-12-20-circle-light`，文件名以 `circle-` 开头。8 个关卡各一张，另加 `curling-on-cube` 灯靠近粘合边、拖灯中、关灯、390 宽度。

### 5.3 验收命令

同原规格 5.3 节全部命令。浏览器打不开时，写好测试并在报告中说明，由主会话运行，不要绕过沙箱限制。

## 6. 约束

- 不提交、不推送。不碰 `ramified_minigames_classic.html` 和 `archive/`，不改推箱子规则和预设数据。
- 工作区已有未提交的改动，不要还原或覆盖。
- 先读 `AGENTS.md` 和 `implement_plan/ramified_i18n_principles.md`。
- 不改变扇形灯的外观和行为，选项文案除外。

## 7. 交付

报告写到 `implement_plan/tasks/2026-12-20-sokoban-circle-light.report.md`，不超过一页：改了哪些文件、各命令结果、性能数字、与规格不同之处、没有验证的内容。

## 验收（主会话）

5.3 的命令全部通过（浏览器测试由主会话运行）。产品代码没有返工，只修正了 `ramified_minigames_light_view_ui_test.js`：

- classic-fans-glue 门后的亮带太窄，取不到样：圆外按原尺寸比较，圆内放大后比较。
- 恰好穿过格点角的射线有歧义：从两侧各追一次，结果一致才比较，跳过的点不得超过 2%。
- 性能：CPU 降频时同一份代码会慢约 3 倍。低于 16 ms，或不慢于同一时刻扇形灯的 1.25 倍即通过。

`curling-on-cube` 拖灯每帧中位数：机器全速时圆形灯 6.5 ms、扇形灯 8 ms；降频时约 20 和 24 ms。缩到最小（降频时）：圆形灯 11.7 ms，扇形灯 118 ms。

未验证：真实手机和 iPad。
