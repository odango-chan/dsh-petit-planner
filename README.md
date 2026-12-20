# dsh-petit-planner

星布谷地室外家园景观设计 Agent。在 DeepSeek Harness 中增加「星布谷地 · Petit Planner」模式，通过 PetitMaker MCP 操作谷地工坊的当前地图，以其原有 3D 编辑器展示结果。非游戏官方插件，不修改游戏或 DSH 本体。

## Git 直装体验分支

```sh
dsh plugin --profile desktop add "github:odango-chan/dsh-petit-planner#demo/git-install-20261217"
# Web 用户改用 --profile web
```

本分支包含从同一源码预构建的 Client，DSH 直接获取 Git 包，无需手动 clone、编译、下载 tarball 或授权 prepare 脚本。Bundle 已启用 Web Sidebar Browser；重启 DSH 后新建星布谷地会话，点击「连接谷地工坊」。0.1.1：点击「连接谷地工坊」直接复用当前 Session 的 MCP live_connect，打开官方配对 URL；在 PetitMaker 内亲自确认，按钮自动轮询连接结果，无需手抄配对码或向模型回复已连接。不会自动执行地图操作。已连接时只检查状态，不再打开新的地图。对于非公开仓库，须具备 Git 仓库访问权限；实际内嵌页面与 MCP 配对尚待验收。

### 0.1.5 完整 688 项缩略图视觉知识

- [完整视觉候选索引](skills/outdoor-planning/references/catalog/README.md)：53 件逐张详细分析、另外 635 件分类联系表逐件目视描述，所有 688 件均从同一版本真实 PNG 提取调色板；同时保存原图哈希用于增量复核。不复制原图。
- [选材与搭配方法](skills/outdoor-planning/references/material-selection.md) 明确功能、主次、配色、材质外观与风格组合；不是硬性游戏规则。仍需实时 MCP 验证适用性，并以真实 3D 审查场景。
- 本版本仅更新 Skill 与附带知识，未新增运行服务、模型调用或 MCP。

### 0.1.4 完整候选目录与扩充审美图鉴（历史）

- [688 项分类索引](skills/outdoor-planning/references/catalog/README.md)：家具及装饰相关七类目录全部纳入，按需查询；与 GameWith 社区家具图鉴 946 个名称同名匹配 668 项，20 项尚待别名/版本核对。
- [53 件真实物件审美图鉴](skills/outdoor-planning/references/item-aesthetics.md)：增加 30 件目视核对物件；其余 635 件仅为目录元数据候选，未通过视觉审核。
- 仍由实时 MCP 核对可放置性及属性，库存由用户确认。不复制原图，不新增运行服务、本地数据库或新的 MCP；真实 3D 验收未运行。

### 0.1.3 家具与庭院审美知识样板

新增 [23 件真实物品审美图鉴](skills/outdoor-planning/references/item-aesthetics.md) 和 [5 类庭院场景搭配](skills/outdoor-planning/references/courtyard-scenes.md)，接入原 outdoor-planning Skill 按需读取。每件已核对同一上游版本的真实目录及缩略图，原图仅链接、不随插件分发；描述外观与建议风格、搭配、朝向及反例独立记录。实际候选仍查询 MCP 和玩家库存，场景尚待真实 3D 验收。知识内容更新，不新增工具、MCP 或预览窗口，不变更地图和连接实现。

### 0.1.2 景观设计刷新

调整 outdoor-planning 规划 Skill 与新增景观构图参考：自然田园以住宅与日常活动为焦点，优先处理空间、留白、层次与材质；功能区共享景观边缘，避免无目的十字轴、强制闭环及过量铺装。先审视局部样板再扩展，建造检查与真实视觉评审独立。模型无图像能力时只报告布局推断，不宣称通过视觉验收。此版未改动连接实现，亦未对真实地图执行写入。

## Demo 安装（开发者构建）

验证基线：DSH 0.3.0-rc.3（已验证本地 Bundle 安装与配置合成）、PetitMaker MCP 2.5.882（已验证协议）、Node 24.24.0。使用 DSH 的现有 Web profile 和模型；不需要另外填写模型 API Key。须在浏览器和 DSH 同一电脑运行，建议 Chrome/Edge；需要 npm 可访问。本地隔离 Web profile 已验证 Bundle 安装和配置合成；实际 UI 会话与配对待验收。

1. 克隆本仓库，检出 Demo 分支；执行 `npm pack`，生成 `dsh-petit-planner-0.1.0.tgz`。
2. 将这个本地 tarball 作为 DSH Bundle 安装到 Web profile（将绝对路径替换为实际路径）：

   ```sh
   dsh plugin --profile web add /absolute/path/dsh-petit-planner-0.1.0.tgz
   ```

   Windows 使用对应的绝对路径并加引号。若所用 DSH 版本不接受本地文件路径，不要尝试修改全局配置；记录版本并使用 Creator 模式或提供的本地 Bundle 安装机制复核。若提示重启，则重启 Web profile。
3. 新建 DSH 会话，选择「星布谷地 · Petit Planner」，说“连接谷地工坊，先不修改任何地图”。
4. 打开助手返回的官方谷地工坊配对链接，或在 [petitmaker.cc](https://petitmaker.cc/) / [petitmaker.com.cn](https://petitmaker.com.cn/) 的外部智能体面板输入本次配对码；亲自点击连接，按浏览器要求允许本地网络访问。配对码只在本次使用，不要公开。
5. 打开室外地图的副本，在编辑器圈选区域，保留编辑审批；使用下方示例。先确认方案再修改，最后在原编辑器切换 3D 检查效果。

固定的 MCP 版本避免无提示执行任意新发布程序。npx 在首次执行时从 npm 获取该版本。若官方站点与 MCP 版本不兼容，停止并显式更新版本，重新执行协议测试，不绕过版本校验。

## 可导入的实测样板

[田园小宅地图存档](examples/cottage-garden.json) 由 PetitMaker 2.5.882 自身的 file-mode MCP 建造并导出。打开谷地工坊，导入 JSON，在地图坐标 (100,70)–(121,84) 查看住宅、农田、花田与连接小路，切换 3D 查看。该地图是独立的测试模板，勿覆盖自己的规划地图。详见 [设计与 DSH 提示词](examples/cottage-garden.md) 和 [验收记录](examples/verification.md)。

## Demo V2：攻略知识驱动的田园样板

[导入新版地图](examples/cottage-garden-v2.json)，查看坐标 (100,70)–(127,102) 的住宅、30 株作物、40 株杂交亲本、24 株观赏花、4 棵果树，以及后续稀有亲本预留区。V1 保留为比较基线。新版地图通过真实 PetitMaker 导出重读与几何验证，建造检查仍报告有意的西向接入不对称；不宣称游戏内杂交效率或真实 3D 美学已经验收。

- [V2 设计与验收](examples/verification-v2.md)
- [公测杂交知识与来源](skills/outdoor-planning/references/flower-breeding.md)

## 示例

> 先读取选区、区域负载与现有物品。保留原有道路及可用花田；我想要杂交田和好看的观赏花田，维护时方便通行。先给我功能优先和美观优先两套方案，材料仅使用我确认拥有的物品；不确定的负载和杂交规则单独列出，不要修改地图。

确认后可说：“按方案 B，只修改当前选区，先做一小块并验证建造检查，再停下来让我看 3D。”

## 数据边界

- `petitmaker://map` 是编辑器地图与负载概况；目录的 load 与未知负载标记、现有地图的区域约束来自 PetitMaker，不等于实机测量。
- `get_objects` 是摆放对象，不是玩家仓库。库存及游戏规则由玩家补充。当前不接游戏账号，也不支持自动同步衣柜。
- 地图写入须先经用户确认具体方案；这是 Agent 指令约束，不是强制授权沙箱。请同时启用 PetitMaker 的编辑审批；工具错误后停止核对，禁止盲重试。
- 模型不支持读图时使用结构化地图读取；3D 审美验收由用户在 PetitMaker 进行。
- 只使用公开 MCP 协议，没有复制 PetitMaker 的代码、游戏素材或资产。

## 验证

```sh
python3 -m pip install pyyaml
npm test
npm pack --dry-run
npm pack petitmaker-mcp@2.5.882
# 将该 tgz 解压到临时目录，使用解压出的 package/petitmaker-mcp.mjs
npm run test:mcp -- /path/to/package/petitmaker-mcp.mjs
```

静态检查 + 实际 MCP 握手、工具与资源发现、未连接读取拒绝及配对链接生成已通过。使用真实 DSH 0.3.0-rc.3 在隔离 Web profile 通过本地 tarball 安装，并通过 --dump-config 确认 Bundle 和 preset-petit-planner 已进入合成树，未改变默认模式；UI 可选模式、Agent 实例化、配对后的地图读写、Windows 以及 3D 截图均未验收，不将其标记成通过。

卸载使用 DSH Plugins 页面移除 Bundle（如需重启，按提示执行）。该 Bundle 不改变默认 Preset。

## P0-C：独立更新管理

### P0-C.1 本地更新核心

- Ed25519 签名 + 文件 SHA-256 校验；
- 拒绝路径穿越、符号链接和重复文件路径；
- Skill 与 Knowledge 使用独立版本目录；
- Knowledge 通过 active.json 激活，Skill 保留上一版本目录以支持恢复；
- 不联网、不内置发布地址或生产签名密钥，不自动安装。

### P0-C.2 DSH Host / Client 接入（第一片）

当前分支已增加 Host 与 Client 的基础状态闭环：

- Bundle 新增 `petit-planner-updater` Host 插件入口；
- 通过 DSH Typert Remote API 注册 `petitPlanner.getStatus` 与 `petitPlanner.checkUpdates`；
- Client 通过 `ctx.remote.$mount(TYPERT_REMOTE)` 挂载同一份 Remote contract；
- Plugins 页面新增 `plugins.row.config` 设置页，展示 Plugin / Skill / Knowledge 版本、独立激活状态及发布来源状态；
- 仅允许 Owner 读取更新管理状态；
- 发布渠道尚未配置时明确返回 `SOURCE_UNAVAILABLE`，不发起网络请求；
- Skill Filesystem 的 customSkillDirs 指向插件专属 DSH 数据目录（rank 300），插件包内 Skill 作为 bundledSkillDir（rank 600）；复用 DSH watcher，不自建 Registry 或 watcher。

Client 包构建已通过 Linux / Windows CI，但尚未在真实 DSH 0.3.0-rc.3 UI 中验收。用户确认交互、远端发布清单/下载、密钥治理、安装/回滚操作和真实 watcher 热刷新仍未完成。详见 [P0-C updater core 说明](docs/update-core.md)。

## P0-D：PetitMaker 内嵌浏览器验证（Spike）

本分支新增连接入口：在 DSH 会话标题操作区点击「连接谷地工坊」，调用 DSH 官方 Sidebar Browser 的 `ctx.sidebarRight.openTabIn(sessionId, 'browser', { params: { url } })`，打开同一 MCP 会话返回的官方配对 URL（仅允许 https://petitmaker.cc/#pair=...）。仅在用户明确点击时返回链接；轮询不返回配对码。Host 复用 DSH scoped tool pipeline，不调用模型、不新增 MCP 实例。没有自行实现 iframe、WebView 或 3D 渲染器。

**DSH Browser 启用条件：**

- DSH Desktop：官方 Browser 默认启用。
- DSH Web profile：官方 Browser 默认禁用，本 Git 体验分支在 Bundle 中启用随附条目：

  ```yaml
  - id: ui-sidebar-browser
    disabled: false
  ```

  这是 Bundle 声明的 DSH 功能启用项，不是 Petit Planner 自己的浏览器实现，无需用户手工修改 profile。

**本轮已验证真实 DSH 0.3.0-rc.3 Host Remote、原生 MCP live_connect 返回合法链接、状态查询不返回链接，以及更新状态接口。** 真实 Desktop 原生配对、连接确认后的 3D 渲染和地图读写仍待验证。DSH 原生 Browser 的地址检查点可能保留官方配对链接直到页面清理 fragment 或服务重启；插件不另存该链接。 仍需在目标 DSH 实例中确认：浏览器 tab 是否成功打开、PetitMaker 是否允许 iframe 嵌入、WebGL 是否可用、浏览器存储是否能保存/恢复地图，以及 PetitMaker MCP 是否操作到同一个浏览器中的当前地图。如果站点响应头禁止 iframe，官方 Sidebar Browser 不能从客户端绕过；应回退到系统浏览器或向 PetitMaker 维护者询问正式嵌入支持，不做剥离安全响应头的代理。

## 上游资料

- [DSH Bundle](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/bundle)
- [DSH Agent Preset](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/preset/agent-preset)
- [DSH MCP Client](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/mcp/mcp-client)
- [DSH Sidebar Browser](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/client/ui-sidebar-browser)
- [PetitMaker](https://github.com/Stry233/PetitMaker) — reviewed upstream commit b334d02681a93476af30f55582883b2c6470b141
