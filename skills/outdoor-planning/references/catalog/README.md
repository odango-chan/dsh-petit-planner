# 家具与装饰物候选目录（全量静态索引）

更新日期：2026-12-17。来源：[PetitMaker 固定版本](https://github.com/Stry233/PetitMaker/tree/b334d02681a93476af30f55582883b2c6470b141)（完整静态目录 15 类共 869 个不同 ID）。本索引覆盖其中家具、装饰、功能物件、绿植、户外、固定设施及其他共 688 项；其他 181 项不在本轮家具庭院索引范围内，不能据此推断游戏缺项。

| 分类 | 目录条目数 | 已核对缩略图 | GameWith 中文同名候选 |
|---|---:|---:|---:|
| [家具](./furniture.jsonl) | 212 | 23 | 209 |
| [装饰](./decoration.jsonl) | 251 | 3 | 245 |
| [功能物件](./utility.jsonl) | 88 | 6 | 85 |
| [绿植](./greenery.jsonl) | 57 | 4 | 51 |
| [户外](./outdoor.jsonl) | 59 | 16 | 58 |
| [固定设施](./fixture.jsonl) | 13 | 0 | 13 |
| [其他](./other.jsonl) | 8 | 1 | 7 |
| 总计 | 688 | 53 | 668 |

## 使用方式

- 先按场景选择相关类别；家具座椅、桌椅用 furniture，景观框架/灯具/水景用 decoration，植物用 greenery，户外设施用 outdoor 等。仅打开相关 JSONL，不必每轮读取全部七文件。
- 每行一件，`id` 是上游准确 ID，`name/en` 是双语名称，`part/series/mainColors` 为上游元数据（缺省用 null 或空数组），`icon` 是上游缩略图文件名。原始目录：`src/config/catalog/<本文件类别>/<id>.json`；原始缩略图：`src/assets/icons/catalog/<icon>.png`。本插件不复制图片。
- 候选先按功能、系列、目录主色筛选；目录主色不等于实际外观。REVIEWED_THUMBNAIL 表示已按同版本缩略图目视核对，实际描述和搭配见 [真实物件审美图鉴](../item-aesthetics.md)。UNREVIEWED 表示尚未看图，只能作候选；不能猜材质、纹样、视觉重量或摆放效果。能读图时查看原图，否则明确待核实。
- 当前 MCP get_catalog_item 是真实使用前的必要验证（尺寸、放置、旋转、负载、可用性），玩家库存需另行确认；静态目录不能决定是否可摆室外。已目视缩略图不代表实际 3D 已验收。

## 社区图鉴对照

[GameWith 星布谷地简体中文家具图鉴](https://gamewith.ai/petitplanet/zh-hans/furniture)（页面更新 2026-12-05；2026-12-17 核对），共 946 个不同中文名称；同名匹配 668 个不同名称（占本索引 97.1%，占社区名单 70.6%）。EXACT_NAME_CANDIDATE 仅代表中文名称完全一致，尚未逐项核实变体或真实游戏身份；NO_EXACT_NAME 代表未发现完全相同的中文名称，不代表不存在。社区图鉴另有 278 个名称未与该七类静态索引精确匹配；两者范围、命名、版本不同，不能说游戏中一定缺 278 件或宣称精确覆盖率。不能把 GameWith 当作官方全量游戏目录。

20 项待别名或版本核对：

- 初夏香氛圆椅 — `furniture-scent-of-early-summer-round-chair`
- 藤编圆桌 — `furniture-rattan-round-table`
- 潮间曲珍珠箱 — `furniture-seaside-serenade-pearl-chest`
- 潮间曲地毯 — `decoration-seaside-serenade-rug`
- 潮间曲乐谱架 — `decoration-seaside-serenade-music-stand`
- 清楚落地镜 — `decoration-pristine-floor-mirror`
- 传说森林闸门 — `decoration-wonderland-dream-gate`
- 传说森林守卫桩 — `decoration-wonderland-dream-sentinel`
- 田地稻草人 — `decoration-farm-scarecrow`
- 潮间曲落地灯 — `utility-seaside-serenade-floor-lamp`
- 潮间曲浴缸 — `utility-seaside-serenade-bathtub`
- 潮间曲留声机 — `utility-seaside-serenade-gramophone`
- 花香花箱3号 — `greenery-fragrant-flowerbox-3`
- 花香花箱5号 — `greenery-fragrant-flowerbox-5`
- 花香花箱4号 — `greenery-connected-blessings-flowerbox`
- 花香花箱2号 — `greenery-fragrant-flowerbox-2`
- 芳草花艺瓶 — `greenery-fragrant-flower-vase`
- 杂草 — `decoration-wildgrass`
- 花野栖居围栏 — `decoration-floradise-fence`
- 肥料桶 — `other-composter`

## 轻量维护

更新时先固定上游 commit，读取七类 index.ts 指向的 JSON，按 ID 去重和汇总；核对新增/移除/改名、图像变化和 GameWith 当期名单。保留不同证据级别；未核对新图不得沿用旧视觉结论。将变更提交至本仓库，同 Skill 一起更新，不额外启动知识库服务器。