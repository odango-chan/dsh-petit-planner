# 家具与庭院物件审美图鉴（样板 v0.1）

2026-12-17 核对来源：PetitMaker [固定目录版本](https://github.com/Stry233/PetitMaker/blob/b334d02681a93476af30f55582883b2c6470b141/)，23 个物件逐个读取真实目录 JSON，并查看同版本原始 PNG 缩略图。名称、类别、部件、系列、目录主色来自目录；外观是对缩略图的人工语义描述（非 3D 实机）；风格、权重和用途为设计建议，不是游戏规则。目录主色可能与缩略图显著不同，搭配时优先参考可见色彩。单击物件名可在上游查看对应原图，插件不复制图片、不调用客户端资源接口。

不把缩略图推导为真实材质、立体高度、角色互动能力或游戏内获得方式。当前地图使用前按 ID 查询 live catalog 核对尺寸、放置、旋转、负载和可用性；玩家库存另行确认。同系列优先只是设计策略，不保证必须整套使用。仅选与当前场景有关的条目；不因图鉴缺项而排斥其他物品。

| 物件（真实缩略图链接） | 目录 ID / 系列 | 实际缩略图外观 | 适配风格 / 相对视觉权重 | 摆放建议与反例 |
|---|---|---|---|---|
| [银杏叶长椅](https://github.com/Stry233/PetitMaker/blob/b334d02681a93476af30f55582883b2c6470b141/src/assets/icons/catalog/furniture-ginkgo-leaf-bench.png) | `furniture-ginkgo-leaf-bench` / 无系列字段 | 金黄扇叶靠背、棕色坐面、弧形装饰扶手（目录主色：brown） | 明亮自然主题；中高视觉权重 | 观景焦点或秋色花境边缘；避免高饱和花箱围住 |
| [公园长凳](https://github.com/Stry233/PetitMaker/blob/b334d02681a93476af30f55582883b2c6470b141/src/assets/icons/catalog/furniture-park-bench.png) | `furniture-park-bench` / 无系列字段 | 橙棕长板坐面、灰色支脚、无靠背（目录主色：brown） | 朴素中性；低 | 路边短暂停歇，不抢景；不作为华丽主庭院中心 |
| [柚木庭院躺椅](https://github.com/Stry233/PetitMaker/blob/b334d02681a93476af30f55582883b2c6470b141/src/assets/icons/catalog/furniture-teak-garden-lounger.png) | `furniture-teak-garden-lounger` / 无系列字段 | 橙棕木质感框架、浅绿白几何图案软垫、倾斜靠背（目录主色：brown、green） | 轻松田园度假；中高 | 水边或私家庭院，单件斜向景观；不要当餐椅 |
| [藤编圆桌](https://github.com/Stry233/PetitMaker/blob/b334d02681a93476af30f55582883b2c6470b141/src/assets/icons/catalog/furniture-rattan-round-table.png) | `furniture-rattan-round-table` / rattan | 金橙圆桌面、黄绿图案、外撇棕色桌脚（目录主色：brown、orange） | 暖色休闲；中高 | 会客主桌，配同系扶手椅，周围留进出空间 |
| [藤编扶手椅](https://github.com/Stry233/PetitMaker/blob/b334d02681a93476af30f55582883b2c6470b141/src/assets/icons/catalog/furniture-rattan-armchair.png) | `furniture-rattan-armchair` / rattan | 浅米坐垫和椭圆靠背、暖棕编织感扶手与支架（目录主色：brown） | 柔和自然；中 | 围圆桌或单椅朝花境；适合重复两件，不排成等候区 |
| [石园普通石凳](https://github.com/Stry233/PetitMaker/blob/b334d02681a93476af30f55582883b2c6470b141/src/assets/icons/catalog/furniture-stone-garden-stool.png) | `furniture-stone-garden-stool` / stone-garden | 浅米褐色圆柱块体、无靠背（目录主色：grey） | 素雅石园感；低 | 石桌侧或短暂停坐；勿当杂交田障碍物 |
| [石园双人长凳](https://github.com/Stry233/PetitMaker/blob/b334d02681a93476af30f55582883b2c6470b141/src/assets/icons/catalog/furniture-stone-garden-bench.png) | `furniture-stone-garden-bench` / stone-garden | 浅米石板、两粗支柱、柱底绿色苔感（目录主色：grey） | 沉稳自然；中低 | 树荫、水岸或低花境旁；与石园桌凳呼应 |
| [石园普通石桌](https://github.com/Stry233/PetitMaker/blob/b334d02681a93476af30f55582883b2c6470b141/src/assets/icons/catalog/furniture-stone-garden-table.png) | `furniture-stone-garden-table` / stone-garden | 浅米色多边形桌面、柱脚、几何回纹边饰（目录主色：white） | 石园古典感；中 | 与石凳组合；周围保持素雅，避免混用强纹样 |
| [街巷铁艺长椅](https://github.com/Stry233/PetitMaker/blob/b334d02681a93476af30f55582883b2c6470b141/src/assets/icons/catalog/furniture-laneway-iron-bench.png) | `furniture-laneway-iron-bench` / laneway | 灰橄榄整体、镂空几何靠背和卷曲细节（目录主色：grey、brown） | 街巷复古；中 | 正式入口或街道节点；不默认用于乡野木栅栏 |
| [午后花园餐桌](https://github.com/Stry233/PetitMaker/blob/b334d02681a93476af30f55582883b2c6470b141/src/assets/icons/catalog/furniture-afternoon-garden-table.png) | `furniture-afternoon-garden-table` / 无系列字段 | 浅灰白圆桌、蓝黄花纹桌面、细曲线雕饰桌脚（目录主色：white） | 轻盈精致；中 | 小型花园茶点角；搭低饱和座椅，实际坐高需3D检查 |
| [拾穗长椅](https://github.com/Stry233/PetitMaker/blob/b334d02681a93476af30f55582883b2c6470b141/src/assets/icons/catalog/furniture-grainharvesters-bench.png) | `furniture-grainharvesters-bench` / grainharvester | 奶油色弧形靠背、亮黄座面、橙色箱状底座（目录主色：orange） | 暖色收获主题；高 | 农宅旁单件点题；不与金黄叶椅争抢主焦点 |
| [温室工具桌](https://github.com/Stry233/PetitMaker/blob/b334d02681a93476af30f55582883b2c6470b141/src/assets/icons/catalog/furniture-greenhouse-potting-bench.png) | `furniture-greenhouse-potting-bench` / greenhouse | 淡木台面、绿色柜体和背板、可见园艺工具（目录主色：green、brown） | 园艺生产感；中 | 放在屋与田的工作过渡区，非观景主焦点 |
| [旷野木栅栏](https://github.com/Stry233/PetitMaker/blob/b334d02681a93476af30f55582883b2c6470b141/src/assets/icons/catalog/outdoor-rustic-wooden-fence.png) | `outdoor-rustic-wooden-fence` / 无系列字段 | 深棕不规则高低木桩，露出浅棕端面（目录主色：brown） | 粗犷乡野；低至中 | 局部界定田边或入口；不要围死所有区域 |
| [灌木围栏](https://github.com/Stry233/PetitMaker/blob/b334d02681a93476af30f55582883b2c6470b141/src/assets/icons/catalog/decoration-hedge-fence.png) | `decoration-hedge-fence` / 无系列字段 | 鲜绿色圆润灌木块、棕色底部（目录主色：green） | 修剪绿量；中 | 局部遮挡工作区或正式边缘；连续长墙会挡景 |
| [绿野花园亭](https://github.com/Stry233/PetitMaker/blob/b334d02681a93476af30f55582883b2c6470b141/src/assets/icons/catalog/decoration-emerald-garden-gazebo.png) | `decoration-emerald-garden-gazebo` / emerald-garden | 暖棕柱体与拱形支撑、饱和绿色叶形顶饰（目录主色：brown、green） | 童话植物主题；高 | 单个景观目的地，周围留空间，避免与拱门贴堆 |
| [绿野花园拱门](https://github.com/Stry233/PetitMaker/blob/b334d02681a93476af30f55582883b2c6470b141/src/assets/icons/catalog/decoration-emerald-garden-arch.png) | `decoration-emerald-garden-arch` / emerald-garden | 暖橙棕双柱拱、顶部与边角鲜绿叶饰（目录主色：brown） | 童话入口；高 | 设置在真实入口或景观转换处；不应阻断唯一通路 |
| [石园静水池](https://github.com/Stry233/PetitMaker/blob/b334d02681a93476af30f55582883b2c6470b141/src/assets/icons/catalog/decoration-stone-garden-pond.png) | `decoration-stone-garden-pond` / stone-garden | 浅黄米色矩形石围、水面偏绿且有亮绿圆叶（目录主色：orange、brown） | 石园静水小品；中高 | 无自然水景时作为小焦点；已有水岸时可省略，并非真实地形水体 |
| [缤纷百合箱](https://github.com/Stry233/PetitMaker/blob/b334d02681a93476af30f55582883b2c6470b141/src/assets/icons/catalog/greenery-colorful-lily-box.png) | `greenery-colorful-lily-box` / 无系列字段 | 米白花箱、粉紫白黄大花团（目录主色：green） | 柔和彩色花境；中高 | 住宅入口少量点缀；与雏菊箱择一为主要花箱 |
| [缤纷雏菊箱](https://github.com/Stry233/PetitMaker/blob/b334d02681a93476af30f55582883b2c6470b141/src/assets/icons/catalog/greenery-colorful-daisy-box.png) | `greenery-colorful-daisy-box` / 无系列字段 | 米白花箱、蓝紫花瓣与黄橙花心、绿叶（目录主色：brown） | 明亮冷暖对比；中 | 搭素木或浅石，作为路径转角强调；不沿路逐格摆 |
| [绿野守候植雕](https://github.com/Stry233/PetitMaker/blob/b334d02681a93476af30f55582883b2c6470b141/src/assets/icons/catalog/greenery-verdant-guardian-topiary.png) | `greenery-verdant-guardian-topiary` / emerald-garden | 鲜黄绿尖伞状植雕、黄色小点、蓝绿底座（目录主色：green） | 童话造型；高 | 单个识别标志，配绿野主题；自然花境不机械重复 |
| [绿野绽放植雕](https://github.com/Stry233/PetitMaker/blob/b334d02681a93476af30f55582883b2c6470b141/src/assets/icons/catalog/greenery-verdant-bloom-topiary.png) | `greenery-verdant-bloom-topiary` / emerald-garden | 鲜黄绿花苞状植雕、蓝绿底座（目录主色：green） | 童话造型；高 | 正式入口可作配对点景，不能当普通低矮草丛 |
| [藤编置物筐](https://github.com/Stry233/PetitMaker/blob/b334d02681a93476af30f55582883b2c6470b141/src/assets/icons/catalog/decoration-rattan-basket.png) | `decoration-rattan-basket` / rattan | 暖棕圆形篮体、米黄带红橙点状盖面（目录主色：brown） | 暖色生活感；低 | 作为会客区或工作桌附近的小细节，不能堵路 |
| [肥料桶](https://github.com/Stry233/PetitMaker/blob/b334d02681a93476af30f55582883b2c6470b141/src/assets/icons/catalog/other-composter.png) | `other-composter` / 无系列字段 | 亮橙滚筒、浅色中央面板、棕色支架（目录主色：brown） | 醒目实用设施；中高 | 农田维护端，便捷优先；用植被侧遮而非堵塞通行 |

## 维护

每条的目录来源：同一固定版本的 `src/config/catalog/`，以对应 ID 搜索（注意部分 `decoration-` ID 位于 `outdoor/`）。新条目先查目录与真实图像，未看到图像的条目标记“外观待核实”，不得用物件名猜测纹样。若上游变更，重核对 ID、图片与目录后再修订，不从游戏客户端抽取资产。
