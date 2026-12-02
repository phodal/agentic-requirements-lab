# Relay 验收记录

在本地使用 **Chromium 149.0.7827.0** 通过 DevTools Protocol 驱动真实浏览器。测试部署形态为 `http://127.0.0.1:4173/agentic-requirements-lab/`（模拟 Pages 项目子路径）及直接打开 `file://.../relay-offline.html`。使用独立浏览器测试配置；以下结果不代表演示应用中的模拟交付证据。

| 验收场景 | 验证结果 |
| --- | --- |
| 1. 建立需求 | 创建一条带 Feedback 来源的复杂需求；获得新 REQ ID，可在列表搜索 |
| 2. 模拟澄清 | 分类为 Identity，移动至 Discovery，呈现 3 个问题并保存人工答案 |
| 3. 建立专属画布 | 从新需求生成图；确认节点归属这条记录 |
| 4. 编辑业务流程 | 更改标题与内容，用真实鼠标事件拖动；缩放与适应画布；Demo Agent 添加规则，手工连接，删节点后无悬挂边 |
| 5. 运行原型 | 在画布命中真实按钮：无效提交、有效邀请、重置均通过；Studio 切换独立模式和变体，走异常路径；保存/恢复版本、提交版本反馈和模拟仓库审阅 |
| 6. 确认 Spec | 确认来源包含编辑后的流程，改写任务、检查 Diff、核对人工确认勾选前不可发布，发布 V1 |
| 7. 追溯交付 | 批准前无交付；批准后核对 V1、任务、40 位 SHA、PR、测试 fixture、截图、三帧回放和固定版本的可交互 Showcase |
| 8. 刷新恢复 | 同源刷新后核对节点坐标、版本反馈、Spec 和交付；编辑来源触发 drift 但 V1 不变。单文件刷新保留 Quick 需求，并可跳过画布生成 Spec |

补测通过：亮/暗切换、390px 视口列表无水平溢出、三种入口可切换，子路径加载及 hash 深链刷新正常。浏览器运行时、控制台、HTTP 错误和关键资源加载失败均为 **0**。

`npm ci`、`npm test`（6/6）、`npm run build` 通过。可从源码运行 `node scripts/browser-smoke.mjs` 复现浏览器检查；前置条件见 README。未跑跨浏览器矩阵、屏幕阅读器审计或多人协作。

## GitHub Pages 线上复验

- 仓库：[phodal/agentic-requirements-lab](https://github.com/phodal/agentic-requirements-lab)（公开）。
- 在线 Demo：<https://phodal.github.io/agentic-requirements-lab/>，`index.html`、`src/app.js`、样式与 `relay-offline.html` 均返回 **200**。
- `.github/workflows/pages.yml` 的 build 与 deploy 两步均成功；同一套 8 场景浏览器脚本以 `DEMO_URL` 指向线上地址再次全部通过，运行时/控制台/资源错误为 **0**。
- 直接加载 `#/requirements/REQ-104/canvas` 与 `#/requirements/REQ-104/spec` 深链成功（画布 6 个节点、嵌入式原型可运行；Spec 显示 V2 In review 与已批准基线）。项目子路径与 hash 路由无需 SPA 回退。

浏览器脚本会清理并写入其专用测试配置中的 LocalStorage；这只影响该无头配置，不会改动真实访客浏览器中的数据。部署结果不等于真实用户验收或生产可用性。
