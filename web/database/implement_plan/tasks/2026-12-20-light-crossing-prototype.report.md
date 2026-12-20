# 灯穿过粘合边：原型报告

已实现独立的 `implement_plan/prototypes/light_crossing.html`、`light_crossing_core.js` 和 `light_crossing_core_test.js`，无需服务器。既有产品文件未修改。

**测试结果**

- `node implement_plan/prototypes/light_crossing_core_test.js` 通过。立方体 186 次穿越、5918 次光线连续性比较；loop 61 次穿越、1950 次比较。目标误差、贴墙滑动、分歧点避让、绕点旋转和三次平移均通过。
- 分歧点的棋盘坐标代表数为立方体 14（对应立方体的 8 个顶点），loop 4（两条边界的粘合端点）。普通粘合边格点的绕行变换为恒等。
- `node js/ramified_minigames_light_view_test.js`、`node js/ramified_minigames_i18n_test.js` 均通过。
- 模拟 DOM/canvas 测试通过，覆盖三种灯、相对拖动、归位动画及中断、立即归位、不归位、减少动态效果、窄画布。

**规格差异及未验证项**

- 按规格保留「关卡」「灯」「穿过时」「松手归位」四组原生选项、「重来」按钮和「拖动画布任意处移动灯」提示。无多余按钮或说明文案可删。
- 浏览器访问权限受阻，尚未实测 `file://` 打开、1280×900 / 390px 布局、真实触摸、渐变观感以及归位手感。模拟测试无法替代视觉验收。
