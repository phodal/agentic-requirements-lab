# Agentic Requirements Engineering：竞品研究

调研快照：2026-12-02。范围为 18 个产品或项目：9 个商业产品、9 个开源项目。设计落点见 [Relay 产品设计](product-design.md)。

## 结论与证据口径

**市场上已有四条可借鉴的链路，但不能把它们当作同一条链路。** Linear 把来源与状态挂到稳定的事项记录上；Miro 把分散的材料变成可编辑的图、文档或原型；Alloy 和 Onlook 分别演示了从捕获的界面与从真实运行的代码出发；OpenSpec、StrictDoc、Doorstop 等则提供了差异评审、关系索引或变更提醒的先例。Relay 应把这些能力放在同一个需求 ID 下，而不是让一张画布、一段聊天或一个已合并 PR 代替需求本身。

- **界面证据**：官方截图、动图或有具体按钮、步骤的操作指南。它说明交互存在或获官方记录，不代表在本次调研中登录各产品逐项实测。
- **实现证据**：公开的源文件、配置、SDK 或接口合同。闭源产品仅可验证所引用的公开层，不能由 API 推断私有应用或模型实现。
- **推断 / 未验证**：对 Relay 的建议、对市场空白的判断，或无法由公开资料证明的能力。Beta、需要特定套餐、须启用集成的能力不等同于默认可用。文档及默认分支会随版本变化。

## 四个主对标

### 1. Miro Specs：画布作为可操作的上下文

- **信息架构与界面**：主要入口是 Board；便签、卡片、图形是 Board Item，文档、图、原型等是可打开的 Formats。用户可先选择画布内容，或从创建工具栏打开 Sidekicks 对话。官方 [Specs 功能页](https://miro.com/products/specs/) 有 [画布截图](https://images.ctfassets.net/x3tur5ylnyf2/1QCX7vths75pXPa8CgaFy3/19faeddfe2b51e48cd550b93985e0f9a/2_miro-canvas25_Specs_product-image_EN_4_3_2x.png)；[Create with AI](https://help.miro.com/hc/en-us/articles/20164358139794-Create-with-AI) 与 [Sidekicks](https://help.miro.com/hc/en-us/articles/30139627329042-Sidekicks) 有从选中内容或提示创建 Format 的操作说明。
- **从材料到原型**：选中便签、图或截图作为上下文，生成/迭代流程图、文档或原型。[Miro Prototypes 指南](https://help.miro.com/hc/en-us/articles/26654269713682-Miro-Prototypes) 区分 HTML Embed 与可编辑 Prototype，并记录在元素间连线、用 Preview 点通多屏、从截图转换为可编辑原型。HTML 是实际渲染，而非把每个界面元素画成 Miro 形状；[套餐对照](https://help.miro.com/hc/en-us/articles/26654102601874-Miro-Prototypes-overview) 单独列出 AI 生成和交互导航的限制。
- **接口与源码边界**：[Board Items](https://developers.miro.com/docs/board-items) 和 [Connector](https://developers.miro.com/docs/websdk-reference-connector) 提供对象与有端点的连线模型；[MCP 工具合同](https://developers.miro.com/docs/miro-mcp-tools) 记录了类型化格式创建和旧工具迁移。开源项目 `miro-ai` 中的提取技能见第 12 项，足以说明编码工具如何读取选定的画布产物；它不是 Miro 编辑器或 Sidekick 的实现。
- **不能据此断言**：截图复刻不是绑定到生产组件；可读写 MCP 不等于 Spec、Git Commit 和测试结果自动保持语义一致。Miro 的粒度是画布与画布对象，Relay 另外需要需求级入口、版本基线与审核。

### 2. Alloy：从现有产品开始，在原型与仓库之间明确切换

- **信息架构与界面**：[Concepts](https://alloy.app/guide/concepts) 区分 Workspace、Capture、Prototype 与 Component。Capture 在工作区集中管理；Prototypes 页面提供搜索、创建人筛选和缩略图入口；编辑器用聊天侧栏加中央预览，且可选中一个按钮或表单定向更改。[快启](https://alloy.app/guide/quick-start)、[原型、版本与分享](https://alloy.app/guide/how-to-prototype) 和 [Visual editing](https://alloy.app/guide/visual-editing) 记录具体操作，含移动视口、从聊天历史恢复及公开/私有链接。官方文档提醒恢复旧版本可丢掉之后的改动，须先副本保存。
- **两条流程**：① 公开链接或浏览器扩展捕获现有页面，以结构与样式作为原型起点；提示改界面、点通预览、分享。[导入指南](https://alloy.app/guide/import) 明确一次捕获一页，复杂交互可能需要重建；[产品页的 Figma 问答](https://alloy.app/) 区分 Figma Design 导入与当前屏幕导回 Figma，不应描述为生产代码往返同步。② [GitHub 连接指南](https://alloy.app/guide/github-codebase-connectivity) 记录选仓库、启动 Workspace Setup、看真实 Preview、按 `Push Code` 打开 PR。第一次 Setup PR 用于评审运行环境配置，不一定是业务功能变更。合并后，仓库中的 `.alloy/environment.json` 与其指向的 Compose 文件为启动配置的权威来源。
- **界面与实现证据**：[仓库连接界面截图](https://alloy.app/images/guide/github-codebase-connectivity/2_workspace_github_settings_pane.png)、[Setup 完成预览截图](https://alloy.app/images/guide/github-codebase-connectivity/9_workspace_setup_complete.png)；[公开集成样例仓库](https://github.com/alloyhq/github-integration-template) 与 [Cursor 插件](https://github.com/alloyhq/cursor-plugin) 是外围实物；[官方 GitHub 说明](https://github.com/alloyhq/.github/blob/main/README.md) 描述 Cloud Agent 与 PR 流程。没有用这些仓库推断 Alloy 编辑器、捕获算法或云代理内部实现。
- **不能据此断言**：视觉相似不保证沿用生产组件的 API、业务逻辑或后端；仓库能启动也不保证原型与需求相符。借鉴的是清晰标记起点、改动范围和提交审批，而非把 Relay Demo 原型描述为已连接仓库。

### 3. Onlook：运行中的代码、可丢弃的探索、普通 PR

- **信息架构与界面**：[界面导览](https://docs.onlook.com/start/interface) 区分 Projects 页与 Editor。一个 Workspace 对应引入的代码库，一个 Project 是独立分支副本。编辑器顶栏管理标签和 Git 状态，左侧有画布对象/页面，中央是可平移缩放的 Live Browser Frames、Artifacts、文字与图片，右侧是 Agent 对话。Design 模式选择元素并定向提示，Preview 模式像访客一样点通真实页面。[快启](https://docs.onlook.com/start/quickstart-codebase) 给出从本地代码到画布的具体步骤；[官方产品演示](https://www.onlook.com/) 与 [仓库 UI 素材](https://github.com/onlook-dev/onlook/tree/main/assets) 可作参照，后者可能含旧版画面，不作为当前界面的唯一依据。
- **框架与源码**：当前文档针对 `main` 的 Electron 桌面版：按项目自己的命令在独立 Git worktree 启动 dev server，画布用 WebView 呈现；真实组件、CSS 和交互来自运行的应用。另有不修改仓库、独立渲染的 [Artifacts](https://docs.onlook.com/canvas/artifacts)。[架构说明](https://docs.onlook.com/developers/architecture) 可对应到固定修订的 [AGENTS.md](https://github.com/onlook-dev/onlook/blob/2ac0a2b9bce4110a615b5e484cec445cb7d4f7e7/AGENTS.md)、[worktree 模块](https://github.com/onlook-dev/onlook/tree/main/apps/studio/src/main/workspace)、[Frames](https://github.com/onlook-dev/onlook/tree/main/apps/studio/src/main/frames)、[Agent host](https://github.com/onlook-dev/onlook/tree/main/apps/studio/src/main/agent-host) 和 [共享事件合同](https://github.com/onlook-dev/onlook/tree/main/packages/events)。[浏览器版 `v1`](https://github.com/onlook-dev/onlook/tree/v1) 使用不同架构，不与桌面版混述。
- **交付**：[创建 PR](https://docs.onlook.com/handoff/create-a-pull-request) 用顶栏状态按钮显示下一步，文档区分 GitHub 权限、Claude 流程中的审批及后续更新。[工程师评审说明](https://docs.onlook.com/handoff/what-your-engineers-see) 说明最终仍是普通 GitHub 分支/PR，检查失败有单独处理路径。
- **不能据此断言**：Onlook 能改变真实代码，不等于它拥有需求、Spec 或验收条目的双向版本关系；当前桌面版也不能直接变成 Relay 的静态浏览器组件。可复用思路是将选取/编辑与实际体验分开，并把隔离预览与 Git 写入分开。

### 4. Linear Agent：结构化收件箱、上下文内代理与 Git 关系

- **信息架构与界面**：Workspace/Team → 项目、周期与 Issue；Issue 通过稳定 ID、属性、关系、评论及活动历史成为日常入口。[Triage 操作指南](https://linear.app/docs/triage) 记录接受、拒绝、合并重复与稍后处理；[客户请求](https://linear.app/docs/customer-requests) 可在项目或 Issue 上保留客户需求上下文，[Custom Views](https://linear.app/docs/custom-views) 则按属性筛选。[官方 Agent UI 截图](https://webassets.linear.app/images/ornj730p/production/7c4f95deb251038467a652d0f0195e6d1c92db8a-1998x1650.png) 与 [Agent 操作说明](https://linear.app/docs/linear-agent) 展示独立聊天、工作项评论内的 `@Linear` 以及多聊天标签。Relay 借鉴的是稳定事项与低成本扫描，并不声称 Linear 自身当前的默认首页一定是列表。
- **澄清与执行**：[Triage Intelligence](https://linear.app/docs/triage-intelligence) 在启用且套餐支持时，建议团队、项目、负责人、标签和重复关系；可人工接受/拒绝，部分属性可配置自动应用。[第三方 Agent 平台](https://linear.app/docs/agents-in-linear) 把委派与评论 `@` 变成任务上下文里的动作；[云编码 Agent](https://linear.app/docs/linear-cloud-coding-agent) 能在启用后从清晰 Issue 进入可跟踪会话，再进草稿 PR 和 Reviews。原生 Agent 与第三方平台不是同一实现。
- **接口与关联证据**：[Agent 交互合同](https://linear.app/developers/agent-interaction) 公开会话 webhook、结构化上下文、后续提示和 `AgentActivity` 行为；[Linear SDK 源码](https://github.com/linear/linear/tree/master/packages/sdk) 是公开客户端，不是 Linear 私有服务端源码。[GitHub 集成](https://linear.app/docs/github) 记录以 Issue ID、分支名或 PR 文本建立关联，区分 closing、non-closing 与 related，以及可配置的状态移动；另有 GitHub Issue 同步。文档内含状态自动化演示。
- **不能据此断言**：GitHub 状态成功或 PR 合并是交付信号，不是对特定 Spec 版本或特定验收行为的验证。Figma 等连接器带来可查上下文，不等于有共享的可编辑需求画布或生产组件驱动原型。

## 其余商业产品（5–10）

| 项目 | 官方文档记录的工作流 | Relay 可借鉴 / 不应推断 |
| --- | --- | --- |
| **5. Magic Patterns** | [设计系统导入选择](https://www.magicpatterns.com/docs/documentation/design-systems/importing/overview) 区分只读连接组件仓库、文件导入、生产组件库与项目代码上下文；扫描后的组件和样式要审阅。生产 React 库采用 [引导式接入](https://www.magicpatterns.com/docs/documentation/design-systems/importing/npm-package)，可用 Storybook 或 MCP 提供用法上下文。 | 区分令牌、组件运行时、用法文档三种来源。通常不能由只读代码上下文推断已导入设计系统；新提交也不是自动同步。 |
| **6. Augment Intent** | [产品发布说明](https://www.augmentcode.com/blog/intent-a-workspace-for-agent-orchestration)、[操作文档](https://intentapp.dev/docs) 说明 Workspace 内有共享 Living Spec 和 Agent 分工；[从提示到 PR 的走查](https://www.augmentcode.com/guides/intent-walkthrough-prompt-to-merge) 展示协调、实现与按 Spec 验证后处理差异。 | 把目标、非目标、任务与验收写在公共对象上，审批留给人。走查证明工作流有文档示例，不证明所有项目都有逐条验收证据或自动强制治理。 |
| **7. Figma Make** | [操作导览](https://help.figma.com/hc/en-us/articles/31304412302231-Explore-Figma-Make)、[添加设计上下文](https://help.figma.com/hc/en-us/articles/31304529835671-Attach-files-to-a-prompt-in-the-Figma-agent-and-Figma-Make) 展示将 Figma 层、组件、Frame/链接加入对话，再生成并迭代可运行界面；符合资格时可 [发布至公共 URL](https://help.figma.com/hc/en-us/articles/31304586129559-Publish-update-or-unpublish-a-Figma-Make-file)。 | 给原型单独的预览与分享动作。添加 Figma 组件作为上下文不等同于复用项目运行时的真实 React 组件或无损同步设计。 |
| **8. Productboard Spark** | [帮助中心](https://support.productboard.com/hc/en-us/articles/44571897288723-Productboard-Spark) 展示从有来源的反馈、主题/机会进入聊天和文档；[上下文管理](https://support.productboard.com/hc/en-us/articles/48211561959315-Context-management-in-Spark) 区分工作区知识与本次会话附件。[发布说明](https://www.productboard.com/blog/introducing-spark-agentic-product-system/) 对部分机会/发现入口标 Beta。 | 在需求和引用的反馈之间保留来源，而不是把摘要当成客户原话。机会排序不等于交付优先级，也不是代码级验收。 |
| **9. ChatPRD** | [快速开始](https://www.chatprd.ai/docs/quickstart)、[项目上下文](https://www.chatprd.ai/docs/create-and-use-projects)、[文档评阅](https://www.chatprd.ai/docs/improving-documents) 展示模板化写作、集中上下文，以及对策略、结构、清晰度和完整性提出可审阅的逐段 Diff。 | 将文档建议与用户确认分开；PRD 质量分数不等同于测试覆盖或发布证据。 |
| **10. AWS Kiro** | [Specs 文档](https://kiro.dev/docs/specs/) 说明需求/缺陷分析、技术设计、可执行任务分别产出 `requirements.md`/`bugfix.md`、`design.md` 与 `tasks.md`，能按任务执行并查看状态。 | 用场景描述接受条件、用任务区分交付；不要把阶段变成所有需求的强制向导，任务完成也不可替代验收。 |

## 其余开源项目（11–18）

| 项目 | 文档或源文件可证实的机制 | 可复用与限制 |
| --- | --- | --- |
| **11. Plane** | [开源仓库](https://github.com/makeplane/plane)、[核心对象](https://docs.plane.so/introduction/core-concepts) 区分 Workspace、Project、Work Item、Cycle、Module、View 与 Page；[`Issue` 源码模型](https://github.com/makeplane/plane/blob/efa46d28/apps/api/plane/db/models/issue.py) 有项目序号、状态、父任务和外部来源字段。 | 借鉴列表/过滤和稳定标识，不移植整套工作管理系统；它的 Work Item 也不直接等同于长期的业务 Requirement。 |
| **12. miro-ai** | [公开仓库](https://github.com/miroapp/miro-ai) 和 [`miro-code-spec` 技能源文件](https://github.com/miroapp/miro-ai/blob/main/claude-plugins/miro/skills/miro-code-spec/SKILL.md) 记录从 Board 或 Item 深链接提取上下文，按类型落成 Markdown、JSON、HTML 等，依赖 Miro MCP。 | 借鉴按对象导出与 ID 深链接；技能转换图为描述不保证无损，也不是白板源码，不能由提取能力推断自动双向同步。 |
| **13. OpenSpec** | [工作流](https://github.com/Fission-AI/OpenSpec/blob/main/docs/workflows.md)、[审阅指南](https://github.com/Fission-AI/OpenSpec/blob/main/docs/reviewing-changes.md) 区分生效 `specs` 与 `changes` 下的提案、设计、任务及增删改名增量，支持同步、验证工作流和归档。[工件依赖 schema 源码](https://github.com/Fission-AI/OpenSpec/blob/main/src/core/artifact-graph/schema.ts) 检查 ID、依赖和循环。 | 借鉴 Draft 对 Baseline 的增量、场景和结构检查；`verify` 的 Agent 工作流不是确定性的业务验证，也不天然为归档强制门禁。 |
| **14. GitHub Spec Kit** | [仓库与 CLI](https://github.com/github/spec-kit)、[快速开始](https://github.com/github/spec-kit/blob/main/docs/quickstart.md)、[命令参考](https://github.com/github/spec-kit/blob/main/docs/reference/agentic-sdd.md) 记录 constitution、specify、clarify、plan、tasks、analyze、implement。澄清把答案写回规范；分析指令定义为只读地报告工件间冲突，不自动修复。 | 借鉴区分「要什么」和「如何实现」、小需求轻路径与需求质量清单。模板/Agent 工作流不是托管追溯平台。 |
| **15. BMAD Method** | [仓库](https://github.com/bmad-code-org/BMAD-METHOD)、[分规模工作法](https://docs.bmad-method.org/start/how-bmad-works/)、[UX 与架构说明](https://docs.bmad-method.org/plan/design-ux-and-architecture/) 与 [PRD 技能源码](https://github.com/bmad-code-org/BMAD-METHOD/blob/49069b8b/src/bmm-skills/2-plan-workflows/bmad-prd/SKILL.md) 体现按风险选用产品/UX/架构产物、技能引导和按可验收能力拆分。 | 借鉴不同体量不同严谨度，有未知项就记录而非补写事实；不必搬入所有角色、命令、文档和全套仪式。 |
| **16. Penpot** | [开源仓库](https://github.com/penpot/penpot)、[Tokens](https://help.penpot.app/user-guide/design-systems/design-tokens/)、[Variants](https://help.penpot.app/user-guide/design-systems/variants/)、[Inspect](https://help.penpot.app/user-guide/dev-tools/) 和 [文件格式](https://help.penpot.app/technical-guide/developer/data-model/penpot-file-format/) 记录别名、令牌集/主题、属性变体、HTML/SVG/CSS 检视与 token 数据格式。 | 借鉴语义 token、变体属性和 inspect 交接；导出的样式/标记不等于应用状态机，也不能把 Penpot 整体当作轻量运行时。 |
| **17. StrictDoc** | [开源仓库](https://github.com/strictdoc-project/strictdoc)、[用户指南](https://strictdoc.readthedocs.io/en/latest/latest/docs/strictdoc_01_user_guide.html)、[公开追溯矩阵](https://strictdoc.readthedocs.io/en/stable/traceability_matrix.html) 与 [索引源码变更](https://github.com/strictdoc-project/strictdoc/commit/471e5ca61d74718f98f69f4d55130dc6457cc6ae) 展示 UID、关系、源文件覆盖、正反向追踪。 | 借鉴 ID 与覆盖空洞视图；源码文件存在链接不是代码或行为已经通过测试。 |
| **18. Doorstop** | [开源仓库](https://github.com/doorstop-dev/doorstop)、[条目格式](https://doorstop.readthedocs.io/en/latest/reference/item.html)、[完整性检查](https://doorstop.readthedocs.io/en/latest/cli/validation.html) 记录按条目存储 YAML、UID 对上游链接及指纹；父条目变化后链接标为 suspect，[公开矩阵](https://doorstop-dev.github.io/doorstop/) 展示覆盖。 | 借鉴按版本/指纹标记需复核的下游关系，而非变更时重写旧证据；消除警告是人工确认，不是重新验证产品。 |

## 从研究到 Relay：可复用模式与决策

| 问题 | 决策 | 依据与验证方式 |
| --- | --- | --- |
| 需求如何创建、澄清与分流？ | 先建稳定记录、带原始来源。Agent 给建议和具体问题；小需求在详情中处理，复杂项按需打开专属 Canvas。 | Linear 的 Triage/Work Item、Spark 的反馈来源、Spec Kit 的澄清、BMAD 的规模分流。测新建后是否能不建画布就进入规格。 |
| 如何从讨论走到可验证的产物？ | 把业务目标、流程、问题、规则与验收条件建成有类型的对象；用明确动作从选中的上下文生成原型和 Spec 草稿。 | Miro 的选区与 Format、Onlook 的 Design/Preview、ChatPRD 的建议与 Diff。验证试原型不移动节点，改流程不静默改已确认 Spec。 |
| 什么算复用真实设计资产？ | 分开标示视觉参考、用法指导、Token 和实际组件。Demo 的 Design System 模式确实使用本地组件与 CSS Token；Figma、Storybook、截图、Product Repository 只是带来源标签的参考或示例。 | Magic Patterns 的连接区别、Penpot 的 Token/Variant、Alloy 的 Capture 与真实仓库模式差异。 |
| 如何保持版本一致？ | 记录明确的来源 ID 与版本；Spec 草稿可重新取材，已确认版本不跟随画布或原型静默变化。版本不匹配时提示复核，而非宣称实时双向同步。 | OpenSpec 的增量/基线、Intent 的共享 Spec、Doorstop 的 suspect link。 |
| 何为交付证据？ | 需求 → 已确认 Spec 版本/验收条目 → Work Item → Agent Run → Commit/PR → Verification → Evidence。每条证据说明验证了什么、针对哪个版本/提交、产出来源与结果；Issue 是来源或任务引用。 | Linear/Onlook 的关联与 Git 状态、StrictDoc 的 ID 与反查。已关联、已合并、测试通过、业务验收覆盖分开看。 |

### 直接采用与后续评估

- **现在可采用**：浏览器自己的 DOM、SVG、Pointer Events、CSS 自定义属性和 `LocalStorage`；从以上项目借鉴开放的文件/接口约定、审阅模式与身份模型，不复制私有服务，也不引入第三方运行时。需求、画布和交付关系不依赖购买产品或联网调用。
- **首选后续集成**：为 OpenSpec 导入/导出写适配，而不是把它的 CLI 移入浏览器；对照 Penpot 的主题/别名语义做令牌映射；用 StrictDoc/Doorstop 公开示例验证稳定 UID、反向索引与过期关系策略。Miro MCP/Linear SDK 是将来独立边界的参考，不作为本地 Demo 依赖。
- **按需评估**：Onlook 的 React Flow 用法与 worktree/预览隔离是成熟先例；前者需确认画布体量、键盘与性能需求后，再按依赖审批评估，后者属于服务或桌面执行能力，不是静态页面可达。采用任何开源包或源码前单独确认许可证、版本、维护成本与数据边界。
