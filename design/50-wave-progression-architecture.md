# 50-Wave Progression Architecture Specification (50波次进阶架构全域设计规范)

> **Document Version**: 2.0.0  
> **Specialist Role**: 50-Wave Progression Architect (Agent 1)  
> **Status**: Production Approved Specification & Master Database  
> **Cross-Platform Implementation**:
> - TypeScript Shared Module: `packages/shared/src/stageDatabase.ts`
> - Unity C# Engine Database: `repo/Assets/Scripts/Progression/StageDatabase.cs`
> - Server Configuration / Colyseus: `apps/server/src/systems/WaveDirector.ts`

---

## 1. 核心架构与设计愿景 (Architectural Vision)

本项目设计了完整的 **50 波 Roguelike / 动作生存推进体系**，横跨 **5 大核心主题幕（Acts 1–5）**，每幕严格包含 10 个关卡波次，并在波次节点建立高度仪式感与张弛有度的战术战斗节拍：

```
[ACT 1: Waves 1-10]  沉溺地宫 (The Sunken Crypt & Dungeon)
       └── W5 [MID-BOSS]: 骸骨之王 · 沉沦王庭长眠之主
       └── W10 [ACT CLIMAX]: 终末骨皇 · 莫罗斯 (Moros)

[ACT 2: Waves 11-20] 荆棘黑森林 (The Whispering Thorn Forest)
       └── W15 [MID-BOSS]: 荆棘母兽 · 席尔瓦 (Sylva)
       └── W20 [ACT CLIMAX]: 暮光妖仙女王 · 缇塔妮娅 (Titania)

[ACT 3: Waves 21-30] 熔岩火山 (The Molten Caldera & Bone Forge)
       └── W25 [MID-BOSS]: 远古深渊巨像 · 伊格尼斯 (Ignis)
       └── W30 [ACT CLIMAX]: 熔核炽主 · 余烬领主伏尔甘 (Vulcanus)

[ACT 4: Waves 31-40] 蒸汽工坊 (The Clockwork Steampunk Bastion)
       └── W35 [MID-BOSS]: 发条百夫长 · IV型原型机 (Centurion MK-IV)
       └── W40 [ACT CLIMAX]: 大工程师 · 阿基米德与铁穹巨神 (Archimedes & Iron Titan)

[ACT 5: Waves 41-50] 万魔修罗界 (The Pandemonium Demon Realm)
       └── W45 [MID-BOSS]: 末日审判官 · 马拉考 (Malakor)
       └── W50 [GRAND CLIMAX]: 终末渊皇 · 迪亚波罗斯 (Diabolos Prime)
```

### 1.1 结构性节拍节奏律动 (Rhythm & Pacing)
每个 Act（10波）均遵循经典的心流曲线模型：
1. **波 X1（破冰与熟悉）**: 引入该幕特色杂兵与环境音效，难度适中。
2. **波 X2–X3（增压与混搭）**: 引入机制怪（毒素/远程/突进/自爆），压榨玩家注意力。
3. **波 X4（高压前奏）**: 精英群袭，考验清场群攻，为 Mid-Boss 预热。
4. **波 X5（中阶首领 Mid-Boss）**: 单体机制战 + 护卫小怪，考验单体输出与闪避弹反。
5. **波 X6（机制深化）**: 引入环境机关（陷阱、毒雾、传送带、虚空裂隙）。
6. **波 X7–X8（高难度严苛挑战）**: 混合高威胁组合（重装铁卫 + 狙击手 + 治愈辅助）。
7. **波 X9（终极试炼 Pre-Boss）**: 最大出怪密度与精英词条爆发，战力极限测试。
8. **波 X10（幕关底终极 Boss Act Climax）**: 多阶段华丽多形态 Boss 决战，史诗演出，巨额通关金币。

---

## 2. 五大幕（Acts）世界观与环境机制设计

### Act 1: 沉沦地宫与远古墓园 (Waves 1–10: Dungeon & Sunken Crypt)
- **视觉主题**: 湿冷阴森的黑石墓道、幽绿磷火、倾倒石棺与铁门长廊。
- **背景音乐**: `bgm_act_crypt`, `bgm_act_mire`, `bgm_act_crown`, `bgm_act_throne`
- **核心教学目标**: 玩家基础操作、普攻节奏、近身格挡（Parry）、冲刺无敌帧避弹、优先击杀后排治疗者（Priest）的战术习惯养成。
- **环境机关**: 压力板骨刺陷阱（造成击退与物理硬伤）、落石重压区。

### Act 2: 荆棘迷雾黑森林 (Waves 11–20: Whispering Thorn Forest)
- **视觉主题**: 盘根错节的幽暗古树、荧光毒菇、弥漫的紫绿毒瘴与暗影祭坛。
- **背景音乐**: `bgm_forest_ambient`, `bgm_forest_fungal`, `bgm_forest_midboss`, `bgm_act_climax_titania`
- **核心教学目标**: 走位牵引拉扯、应对高速突进野兽群、毒雾持续伤害规避、魅惑/减速异常状态处理、破除幻象真身。
- **环境机关**: 减速荆棘带（进入减速50%）、荧光毒菇炸裂雾团（中毒致盲）、魅惑孢子风（短暂反转摇杆）。

### Act 3: 熔岩火山与白骨铸炉 (Waves 21–30: Molten Caldera & Bone Forge)
- **视觉主题**: 沸腾翻滚的赤红岩浆海、黑曜石浮岛、喷涌的火山口与悬空工业锻锤。
- **背景音乐**: `bgm_volcano_ambient`, `bgm_volcano_forge`, `bgm_volcano_midboss`, `bgm_act_climax_cinder`
- **核心教学目标**: 场地站位限制、破甲机制（针对超高护甲魔像）、自爆火灵的连锁引爆应用、熔岩下沉后的浮空台阶跳跃。
- **环境机关**: 喷涌熔岩火柱（周期性喷射点燃）、间歇落下的锻造悬锤（秒杀重创）、地表下沉熔浆海（仅四座黑曜石基石安全）。

### Act 4: 蒸汽工坊与齿轮巨都 (Waves 31–40: Clockwork Steampunk Bastion)
- **视觉主题**: 巨大咬合转动的黄铜齿轮、纵横交错的工业传送履带、高压蒸汽排气阀、特斯拉放电线圈与全机械化机甲。
- **背景音乐**: `bgm_steampunk_ambient`, `bgm_steampunk_conveyor`, `bgm_steampunk_midboss`, `bgm_act_climax_titan`
- **核心教学目标**: 机械怪完全免疫流血与毒素！精准躲避弹幕帘幕、切断护盾无人机连线、顺逆传送带位移补偿、弹药反弹力场应对。
- **环境机关**: 高速工业传送带（强制移动改变玩家速度矢量）、高压蒸汽喷口（击飞且致盲）、高压特斯拉电弧地砖（触电麻痹）。

### Act 5: 万魔深渊与修罗界 (Waves 41–50: Pandemonium Demon Realm)
- **视觉主题**: 宇宙悬浮破碎的暗黑神殿、倒悬猩红血月、深渊引力黑洞、虚空裂隙、魔皇王座。
- **背景音乐**: `bgm_demon_ambient`, `bgm_demon_blood`, `bgm_demon_midboss`, `bgm_grand_climax_diabolos`
- **核心教学目标**: 极限终极试炼！重力引力牵引对抗、死印诅咒DPS压力测试、全屏穿透死光预判格挡、多形态首领技能联击、30秒狂暴斩杀。
- **环境机关**: 虚空引力黑洞（持续向中心吸附）、噬魂黑水（临时削减生命上限）、空间割裂死光风暴。

---

## 3. 十大首领详尽规格矩阵 (Boss Specifications: 5 Mid + 5 Climax)

| 波次 | 首领类型 | 首领 ID | 中文名 / 称号 | 基础血量倍率 (HP Mul) | 攻击倍率 (ATK Mul) | 核心招牌机制 (Signature Mechanic) | 阶段数 |
|:---:|:---:|:---|:---|:---:|:---:|:---|:---:|
| **5** | **Mid-Boss** | `boss_king_of_bones` | 骸骨之王 · 沉沦王庭长眠之主 | 1.0x | 1.0x | 重剑破防斩、召唤王庭亲卫枪阵、震地骨刺 | 2 |
| **10** | **Act 1 Climax** | `boss_bone_emperor` | 终末骨皇 · 莫罗斯 | 2.2x | 1.45x | 幽魂骨甲减伤60%、骨牢禁锢、终焉回旋飞刃、深渊狂涌四连劈 | 3 |
| **15** | **Mid-Boss** | `boss_briar_matriarch` | 荆棘母兽 · 席尔瓦 | 2.8x | 1.6x | 墙面弹射折线飞扑、暴雨棘刺齐射、腐蚀酸液地毯 | 2 |
| **20** | **Act 2 Climax** | `boss_dark_fairy` | 暮光妖仙女王 · 缇塔妮娅 | 3.8x | 1.85x | 真假花魂三幻影、追踪毒藤风刃、15秒“枯萎绽放”全灭蓄力 | 3 |
| **25** | **Mid-Boss** | `boss_abyssal_colossus` | 远古深渊巨像 · 伊格尼斯 | 5.2x | 2.1x | 滚石碾压冲撞、双拳撼地扩散火环、全屏地脉熔火喷发 | 2 |
| **30** | **Act 3 Climax** | `boss_cinder_overlord` | 熔核炽主 · 伏尔甘 | 6.8x | 2.35x | 场地沉没入岩浆海、四座浮岛跳跃避难、超新星全屏旋转射线 | 3 |
| **35** | **Mid-Boss** | `boss_clockwork_centurion`| 发条百夫长 · IV型原型机 | 9.5x | 2.8x | 双联加特林旋转弹幕、黄铜偏转反弹护盾、高压气阀过载冲击 | 2 |
| **40** | **Act 4 Climax** | `boss_iron_titan` | 阿基米德与铁穹巨神 | 12.0x | 3.2x | 贯通离子炮、四角特斯拉电网矩阵、座舱弹射双首领狂暴自爆 | 3 |
| **45** | **Mid-Boss** | `boss_doom_inquisitor` | 末日审判官 · 马拉考 | 16.0x | 3.8x | 宿命死印处决诅咒（15s解咒血量）、虚空穿梭双镰斩、玩家职业暗影复制 | 2 |
| **50** | **Act 5 Ultimate** | `boss_diabolos_prime` | 终末渊皇 · 迪亚波罗斯 | 25.0x | 4.5x | 虚空撕裂空间折叠、黑洞万物归一、前四幕首领虚影连击、30秒末日绝杀倒计时 | 4 |

---

## 4. 1–50 波全域关卡数据库总表 (50-Wave Master Stage Database)

| 波次 | 幕 (Act) | 关卡名称 | 关卡类型 | 地形 Biome | 核心怪物池 | 特殊精英与词条 | 首领 (Boss) | 机关陷阱 (Hazard) | 出怪量 | 同屏上限 | 刷怪间隔 | 胜利金币 |
|:---:|:---:|:---|:---:|:---|:---|:---|:---:|:---|:---:|:---:|:---:|:---:|
| **1** | Act 1 | 沉溺地宫 · THE CRYPT | Swarm | 溺亡墓园 | 骷髅刀兵, 腐骨弓手, 骸骨祭司 | 骨盾盾卫 (Sturdy) | 无 | 无 | 12 | 16 | 1.40s | 20 |
| **2** | Act 1 | 潮汐泥沼 · THE MIRE | Swarm | 潮鸣石窟 | 增殖软泥, 电光水母, 自爆孢子虫 | 蛮族冲锋兵 (Swift) | 无 | 无 | 15 | 18 | 1.35s | 25 |
| **3** | Act 1 | 荆棘荒野 · BRIAR WILDS | Swarm | 荆棘祭坛荒野 | 狂暴刺狼, 蛮族冲锋兵, 荆棘女妖 | 骨盾盾卫 (Ironclad) | 无 | 无 | 18 | 20 | 1.30s | 30 |
| **4** | Act 1 | 白骨熔炉 · BONE FORGE | Pre-Boss | 熔骨工坊 | 熔骨幼体, 余烬小鬼, 召唤织女 | 蛮族冲锋兵 (Berserk+Fire) | 无 | 骨火坑 (Spikes 8 DPS) | 22 | 22 | 1.25s | 35 |
| **5** | Act 1 | **王者法庭 · KING'S COURT** | **Mid-Boss** | 渊顶废墟 | 骷髅刀兵, 骨盾盾卫, 腐骨弓手 | 无 | **骸骨之王** | 无 | 16 | 20 | 1.60s | **60** |
| **6** | Act 1 | 堕落裂谷 · FALLEN CHASM | Ambush | 荆棘祭坛荒野 | 自爆孢子虫, 荆棘女妖, 潜影伏击者 | 荆棘女妖 (Swift+Toxic) | 无 | 暗夜荆棘 (Bramble 6 DPS) | 24 | 24 | 1.20s | 45 |
| **7** | Act 1 | 沉没尖塔 · SUNKEN SPIRE | Gauntlet | 熔骨工坊 | 熔骨幼体, 余烬小鬼, 蛮族冲锋兵 | 蛮族冲锋兵 (Ironclad+Crusher) | 无 | 无 | 26 | 25 | 1.15s | 50 |
| **8** | Act 1 | 回响圣殿 · ECHO SANCTUM | Gauntlet | 回声回廊 | 潜影伏击者, 虚空爬行者, 幽灵狙击手 | 幽灵狙击手 (Assassin+Spectral) | 无 | 无 | 28 | 26 | 1.10s | 55 |
| **9** | Act 1 | 烈焰熔核 · CINDER CORE | Pre-Boss | 熔骨工坊 | 余烬小鬼, 熔骨幼体, 蛮族冲锋兵 | 蛮族冲锋兵 (Molten+Berserk) | 无 | 喷涌熔坑 (Magma 15 DPS) | 30 | 28 | 1.05s | 60 |
| **10** | Act 1 | **沉渊王座 · DEEP THRONE** | **Act Climax** | 渊顶废墟 | 骷髅刀兵, 骨盾盾卫, 石像鬼 | 无 | **终末骨皇·莫罗斯** | 无 | 22 | 24 | 1.50s | **120** |
| **11** | Act 2 | 迷雾林径 · MISTY THICKET | Swarm | 荆棘祭坛荒野 | 狂暴刺狼, 剧毒黄蜂, 潜行刺客 | 刺藤潜伏者 (Swift+Toxic) | 无 | 缠行荆棘藤 (Bramble 5 DPS) | 28 | 26 | 1.10s | 65 |
| **12** | Act 2 | 菌丝暗窟 · FUNGAL HOLLOW | Swarm | 菌丝洞窟 | 孢子虫, 增殖软泥, 毒蜂, 真菌萨满 | 真菌萨满 (Rejuvenating+Toxic) | 无 | 沼泽毒瘴 (Poison Fog 10 DPS) | 32 | 28 | 1.05s | 70 |
| **13** | Act 2 | 腐木残根 · TWISTED ROOTS | Ambush | 荆棘祭坛荒野 | 远古树精, 潜行斥候, 腐骨弓手 | 远古树精 (Ironclad+Sturdy) | 无 | 无 | 34 | 30 | 1.00s | 75 |
| **14** | Act 2 | 暗夜树冠 · CANOPY ASSAULT | Pre-Boss | 幽语灌木密林 | 树冠弓手, 暴走蛮熊, 剧毒黄蜂 | 暴走蛮熊 (Berserk+Vampiric) | 无 | 无 | 36 | 32 | 0.95s | 80 |
| **15** | Act 2 | **母兽荆巢 · BRIAR LAIR** | **Mid-Boss** | 幽语灌木密林 | 刺藤潜伏者, 剧毒黄蜂, 狂暴刺狼 | 无 | **荆棘母兽·席尔瓦** | 无 | 24 | 28 | 1.40s | **110** |
| **16** | Act 2 | 妖精祭台 · FAIRY SANCTUM | Swarm | 幽语灌木密林 | 影妖精, 荆棘女妖, 远古树精 | 影妖精 (Illusionist+Swift) | 无 | 魅惑花粉 (Confuse Fog 8 DPS) | 38 | 34 | 0.90s | 85 |
| **17** | Act 2 | 腐木狼穴 · PACK HUNT | Swarm | 荆棘祭坛荒野 | 狂暴刺狼, 刺藤潜伏者, 暴走蛮熊 | 头狼 (Pack Leader+Frenzy) | 无 | 无 | 42 | 36 | 0.85s | 90 |
| **18** | Act 2 | 百草禁地 · BRAMBLE GAUNTLET | Gauntlet | 菌丝洞窟 | 远古树精, 孢子虫, 树冠弓手 | 远古树精 (Ironclad+Shield Aura) | 无 | 铁刺古荆 (Bramble 12 DPS) | 44 | 36 | 0.80s | 95 |
| **19** | Act 2 | 暮光前哨 · TWILIGHT VEIL | Pre-Boss | 幽语灌木密林 | 影妖精, 树冠弓手, 暴走蛮熊 | 影妖精 (Illusionist+Crusher) | 无 | 无 | 46 | 38 | 0.75s | 100 |
| **20** | Act 2 | **暮光穹顶 · TWILIGHT CANOPY** | **Act Climax** | 幽语灌木密林 | 影妖精, 荆棘女妖, 剧毒黄蜂 | 无 | **妖仙女王·缇塔妮娅** | 无 | 26 | 30 | 1.35s | **180** |
| **21** | Act 3 | 火口边缘 · CALDERA RIM | Swarm | 熔骨工坊 | 余烬小鬼, 熔岩熔铸怪, 烈焰战犬 | 烈焰战犬 (Molten+Swift) | 无 | 沸腾熔岩池 (Magma 18 DPS) | 40 | 34 | 0.90s | 105 |
| **22** | Act 3 | 赤红炉渣 · RIVER OF SLAG | Swarm | 熔骨工坊 | 黑曜石魔像, 熔岩投掷手, 余烬小鬼 | 黑曜石魔像 (Ironclad+Crusher) | 无 | 无 | 42 | 36 | 0.85s | 110 |
| **23** | Act 3 | 万锻工坊 · THE CRUCIBLE | Ambush | 熔骨工坊 | 骨盾盾卫, 熔火工匠, 烈火重锤卫士 | 熔火近卫 (Ironclad+Berserk) | 无 | 悬空落锤 (Crush 25 DPS) | 45 | 36 | 0.80s | 115 |
| **24** | Act 3 | 热浪狂涌 · MAGMA SURGE | Pre-Boss | 烈焰熔核 | 自爆火灵, 烈焰战犬, 熔岩投掷手 | 烈焰战犬 (Volatile+Swift) | 无 | 无 | 48 | 38 | 0.75s | 120 |
| **25** | Act 3 | **熔核深渊 · CORE BEHEMOTH** | **Mid-Boss** | 烈焰熔核 | 余烬小鬼, 熔岩熔铸怪, 烈焰战犬 | 无 | **远古深渊巨像·伊格尼斯** | 无 | 26 | 30 | 1.30s | **160** |
| **26** | Act 3 | 黑曜石长廊 · OBSIDIAN RAMPART | Gauntlet | 熔骨工坊 | 黑曜石魔像, 骨盾盾卫, 幽灵狙击手 | 黑曜石魔像 (Ironclad+Shield) | 无 | 无 | 50 | 38 | 0.75s | 125 |
| **27** | Act 3 | 焦土炼狱 · SCORCHED GROUND | Swarm | 烈焰熔核 | 烈焰战狂, 烈焰战犬, 自爆火灵 | 烈焰战狂 (Frenzy+Molten) | 无 | 烈焰余烬径 (Fire Trail 16 DPS)| 52 | 40 | 0.70s | 130 |
| **28** | Act 3 | 燃魂死斗 · FURNACE CLASH | Ambush | 熔骨工坊 | 熔炉祭司, 烈焰战狂, 黑曜石魔像 | 熔炉祭司 (Rejuvenating+Null) | 无 | 无 | 54 | 40 | 0.70s | 135 |
| **29** | Act 3 | 余烬前哨 · ASHEN VANGUARD | Pre-Boss | 烈焰熔核 | 烈焰战狂, 黑曜石魔像, 熔岩投掷手 | 黑曜石歼灭者 (Ironclad+Crush) | 无 | 火雨陨石 (Meteor 22 DPS) | 56 | 42 | 0.65s | 140 |
| **30** | Act 3 | **烈焰王座 · CINDER THRONE** | **Act Climax** | 烈焰熔核 | 余烬小鬼, 熔火工匠, 烈焰战狂 | 无 | **熔核炽主·伏尔甘** | 无 | 28 | 32 | 1.30s | **240** |
| **31** | Act 4 | 蒸汽闸口 · STEAM GATE | Swarm | 蒸汽铸造厂 | 发条步兵, 蒸汽侦查机, 齿轮轮刃兵 | 发条步兵 (Overclocked+Sturdy) | 无 | 蒸汽喷口 (Steam 20 DPS) | 48 | 38 | 0.80s | 145 |
| **32** | Act 4 | 流水生产线 · ASSEMBLY LINE | Swarm | 蒸汽铸造厂 | 轨道狙击工兵, 齿轮兵, 锅炉狂蛮 | 轨道狙击手 (Assassin+Pierce) | 无 | 传输带 (Conveyor Belt) | 50 | 40 | 0.75s | 150 |
| **33** | Act 4 | 活塞连廊 · PISTON ALLEY | Ambush | 蒸汽铸造厂 | 锅炉狂蛮, 维修自动机, 发条步兵 | 锅炉狂蛮 (Ironclad+Crusher) | 无 | 重型汽缸压机 (Piston 35 DPS) | 52 | 40 | 0.72s | 155 |
| **34** | Act 4 | 发电机核心 · DYNAMO CHAMBER | Pre-Boss | 齿轮卫城 | 特斯拉电弧兵, 齿轮兵, 维修自动机 | 特斯拉电弧兵 (Electrified+Swift) | 无 | 特斯拉电弧 (Tesla 25 DPS) | 55 | 42 | 0.68s | 160 |
| **35** | Act 4 | **发条竞技场 · CENTURION ARENA** | **Mid-Boss** | 齿轮卫城 | 蒸汽侦查机, 齿轮轮刃兵, 狙击工兵 | 无 | **发条百夫长·IV型** | 无 | 30 | 34 | 1.25s | **220** |
| **36** | Act 4 | 齿轮迷宫 · GEARWORKS LABYRINTH | Swarm | 蒸汽铸造厂 | 隐形发条刺客, 轨道狙击手, 齿轮兵 | 隐形发条刺客 (Stealth+Swift) | 无 | 咬合齿轮缝 (Gear 30 DPS) | 56 | 42 | 0.65s | 170 |
| **37** | Act 4 | 过载锻炉 · OVERCLOCK ENGINE | Swarm | 超频引擎室 | 自爆机械蜘蛛, 齿轮轮刃兵, 锅炉兵 | 锅炉机甲 (Overclock+Volatile) | 无 | 无 | 60 | 44 | 0.60s | 175 |
| **38** | Act 4 | 气压防线 · PNEUMATIC BULWARK | Gauntlet | 齿轮卫城 | 离子护盾发生器, 锅炉兵, 特斯拉兵 | 护盾发生器 (Shield Aura+Null) | 无 | 带电铁板 (Electric 20 DPS) | 62 | 44 | 0.60s | 180 |
| **39** | Act 4 | 总工程师长廊 · CHIEF WORKSHOP | Pre-Boss | 超频引擎室 | 锅炉狂蛮, 特斯拉兵, 隐形刺客 | 特斯拉突击队长 (Overclocked) | 无 | 无 | 65 | 46 | 0.55s | 190 |
| **40** | Act 4 | **铁穹神殿 · IRON TITAN CITADEL** | **Act Climax** | 超频引擎室 | 蒸汽无人机, 发条步兵, 齿轮轮刃兵 | 无 | **阿基米德与铁穹巨神** | 无 | 32 | 36 | 1.20s | **300** |
| **41** | Act 5 | 万魔之门 · GATES OF HELL | Swarm | 万魔修罗界 | 深渊角魔, 冥火行者, 虚空爬行者 | 深渊角魔 (Void-Touched+Frenzy) | 无 | 虚空裂隙 (Void Rift 25 DPS) | 55 | 42 | 0.70s | 200 |
| **42** | Act 5 | 苦痛之海 · SEA OF TORMENT | Swarm | 万魔修罗界 | 魅魔女王, 怨魂死灵, 深渊角魔 | 魅魔女王 (Vampiric+Illusion) | 无 | 噬魂黑水 (Soul Drain 22 DPS) | 58 | 44 | 0.65s | 210 |
| **43** | Act 5 | 修罗血池 · BLOOD PIT | Ambush | 万魔修罗界 | 炼狱屠夫, 猩红祭祀, 冥火行者 | 炼狱屠夫 (Crusher+Ironclad) | 无 | 无 | 60 | 45 | 0.62s | 220 |
| **44** | Act 5 | 裂隙深渊 · FRACTURED ABYSS | Pre-Boss | 虚空断层 | 虚空织命者, 冥界死光法师, 角魔 | 虚空织命者 (Void+Nullifier) | 无 | 反重力异象 (Gravity Anomaly) | 64 | 46 | 0.58s | 230 |
| **45** | Act 5 | **末日裁决所 · INQUISITION** | **Mid-Boss** | 虚空断层 | 冥火行者, 虚空爬行者, 怨魂死灵 | 无 | **末日审判官·马拉考** | 无 | 34 | 38 | 1.20s | **320** |
| **46** | Act 5 | 绝望回廊 · CORRIDOR OF DESPAIR | Swarm | 万魔修罗界 | 堕落信徒, 深渊角魔, 炼狱屠夫 | 堕落信徒 (Void+Rejuvenating) | 无 | 无 | 68 | 48 | 0.55s | 240 |
| **47** | Act 5 | 噬魂熔炉 · SOUL CRUCIBLE | Ambush | 虚空断层 | 炼狱魔君统领, 猩红祭祀, 魅魔 | 魔君统领 (Ironclad+Pack Leader)| 无 | 深渊不灭图腾 (Totem 15 DPS) | 70 | 50 | 0.52s | 250 |
| **48** | Act 5 | 深渊终焉军团 · ABYSSAL LEGION | Gauntlet | 渊核奇点域 | 魔君统领, 锅炉机甲, 烈焰战狂, 树精 | 终焉魔皇统领 (Ironclad+Void) | 无 | 无 | 75 | 52 | 0.48s | 260 |
| **49** | Act 5 | 暮光终点 · PENULTIMATE TWILIGHT | Pre-Boss | 渊核奇点域 | 四大魔皇近卫 (信徒, 统领, 屠夫, 织命) | 堕落大天使信徒 (Void+Nullifier) | 无 | 渊核奇点风暴 (Singularity 30 DPS)| 80 | 55 | 0.45s | 300 |
| **50** | Act 5 | **终末渊皇座 · PRIMAL ABYSS** | **Grand Climax**| 渊核奇点域 | 深渊角魔, 虚空爬行者, 深渊小鬼 | 无 | **终末渊皇·迪亚波罗斯** | 无 | 35 | 40 | 1.10s | **1000** |

---

## 5. 数学进阶曲线与闭式平衡公式 (Mathematical Scaling Curves)

### 5.1 怪物基础血量倍率分段函数 $HP_{mul}(w)$
确保前幕友好易上手，后幕严苛考验毕业BD：
$$HP_{mul}(w) = 
\begin{cases} 
1.0 + 0.10 \times (w - 1) & (1 \le w \le 4) \\
1.30 \times 1.08^{(w - 4)} & (5 \le w \le 10) \\
2.05 \times 1.07^{(w - 10)} & (11 \le w \le 20) \\
4.03 \times 1.06^{(w - 20)} & (21 \le w \le 30) \\
7.22 \times 1.05^{(w - 30)} & (31 \le w \le 40) \\
11.76 \times 1.045^{(w - 40)} & (41 \le w \le 50)
\end{cases}$$

- **里程碑采样**:
  - $w = 1$: $1.00\times$ (基准)
  - $w = 10$ (Act 1 关底): $2.06\times$
  - $w = 20$ (Act 2 关底): $4.03\times$
  - $w = 30$ (Act 3 关底): $7.22\times$
  - $w = 40$ (Act 4 关底): $11.76\times$
  - $w = 50$ (Act 5 终局): $18.25\times$

### 5.2 怪物攻击力倍率分段函数 $ATK_{mul}(w)$
控制伤害上升幅度平滑，避免后幕满血被瞬间无脑秒杀，突出走位与机制惩罚：
$$ATK_{mul}(w) = 
\begin{cases} 
1.0 + 0.06 \times (w - 1) & (1 \le w \le 4) \\
1.18 \times 1.04^{(w - 4)} & (5 \le w \le 10) \\
1.50 \times 1.03^{(w - 10)} & (11 \le w \le 20) \\
2.01 \times 1.025^{(w - 20)} & (21 \le w \le 30) \\
2.58 \times 1.02^{(w - 30)} & (31 \le w \le 40) \\
3.14 \times 1.018^{(w - 40)} & (41 \le w \le 50)
\end{cases}$$

- **里程碑采样**:
  - $w = 1$: $1.00\times$
  - $w = 10$: $1.50\times$
  - $w = 20$: $2.01\times$
  - $w = 30$: $2.58\times$
  - $w = 40$: $3.14\times$
  - $w = 50$: $3.75\times$

### 5.3 怪物刷怪数量预算 $Count(w)$ 与同屏上限 $Cap(w)$
$$Count(w) = \min(80, \text{round}(10 + 1.45 \times (w - 1)))$$
*(注：Boss波采用定制护卫数量 16–35 只)*

$$Cap(w) = \min(55, \text{round}(16 + 0.8 \times (w - 1)))$$

### 5.4 刷怪间隔 $Interval(w)$ (秒)
$$Interval(w) = \max(0.45, 1.40 - 0.0195 \times (w - 1))$$

### 5.5 经济通关奖励金币 $ClearGold(w)$
- 普通波次：$ClearGold(w) = 15 + 5 \times w$
- Mid-Boss 波次 (5, 15, 25, 35, 45)：在普通公式基础上额外赋能 $+50 \sim +120$ 金币。
- Act Climax Boss 波次 (10, 20, 30, 40, 50)：分别赋能 $120, 180, 240, 300, 1000$ 巨额奖金。

---

## 6. 精英词条系统 (Elite Affix Matrix)

| 词条 ID | 词条名 | 视觉特效 | 数值修正 / 机制效果 | 出现限制 |
|:---|:---|:---|:---|:---|
| `sturdy` | 厚实 | 浅灰色岩石重甲光环 | 生命值 $+80\%$, 击退抗性 $+50\%$ | Act 1 起 |
| `swift` | 急速 | 绿色残影疾风粒子 | 移动速度 $+40\%$, 闪避近战伤害概率 $20\%$ | Act 1 起 |
| `ironclad` | 铁壁 | 金色半透明盾牌 | 正面减伤 $60\%$, 免疫硬直打断 | Act 1 起 |
| `toxic` | 剧毒 | 幽绿毒液滴落 | 攻击附加中毒持续掉血，死后留下毒雾 | Act 1 起 |
| `berserk` | 狂暴 | 猩红怒火升腾 | 每次受击攻速 $+5\%$, 移动速度 $+5\%$ (上限 10 层) | Act 1 起 |
| `rejuvenating` | 愈合 | 翠绿光圈脉冲 | 每秒恢复周围友军 $3\%$ 最大生命 | Act 2 起 |
| `illusionist` | 幻影 | 紫色重影颤动 | 遭受攻击时分裂出 2 个只有 $15\%$ 血量的幻影 | Act 2 起 |
| `molten` | 熔火 | 暗红炽热岩浆流淌 | 脚下生成烈焰轨迹，死后 $1.5$ 秒引发火浪爆炸 | Act 3 起 |
| `crusher` | 碎骨 | 橙色震荡波纹 | 攻击命中造成眩晕 $1.0$ 秒，击碎玩家护盾 | Act 3 起 |
| `overclocked` | 超频 | 耀蓝电流火花喷溅 | 机械专属：全技能冷却时间减半，攻速 $+50\%$ | Act 4 起 |
| `electrified` | 带电 | 蓝色跳跃电弧 | 攻击附加连锁闪电，在玩家与随从间传导 | Act 4 起 |
| `nullifier` | 绝魔 | 虚空暗紫斥力球 | 免疫一切控制效果（冰冻、眩晕、定身、减速） | Act 4 起 |
| `void_touched` | 虚灵 | 黑色重力光芒 | 攻击无视 $40\%$ 护甲，周期性吸引周围目标 | Act 5 专属 |

---

## 7. 模块落地验证与集成 (Integration Verification)

1. **TypeScript Shared Package**:
   - `packages/shared/src/stageDatabase.ts` 已编译入 `dist/stageDatabase.js` 与 `.d.ts`。
   - 导出 `STAGE_DATABASE`、`getStage(wave)`、`isBossWave(wave)`、`isMidBossWave(wave)`、`isActClimaxWave(wave)`、`getActForWave(wave)`。
   - `npm run build:shared` 与 `npm run build:server` 均已 100% 验证通过。

2. **Unity C# Engine Module**:
   - `repo/Assets/Scripts/Progression/StageDatabase.cs` 实现完整 50 波配置。
   - 无缝衔接 `RunState.cs`、`EnemyManager.cs` 与 `InfiniteWaveDirector.cs`。

3. **共享数据存储 (Shared Store)**:
   - 全量数据已注入工作流共享数据总线（Store Keys: `stage_database`, `progression_architect_50_waves`, `agent1_output`），供后续数值、怪物行为设计、UI表现等专员子代理即时获取。
