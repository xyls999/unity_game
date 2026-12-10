你是《沉渊回响》(echoes-of-the-deep) 的数值策划。请先阅读本目录下四份设计文档（只读，不要修改）：
- E:\game\echoes-of-the-deep\design\main-story.md
- E:\game\echoes-of-the-deep\design\content-index.json
- E:\game\echoes-of-the-deep\design\technical-architecture.md
- E:\game\echoes-of-the-deep\design\network-contract.json

然后基于剧本与契约，产出一份**完整配置与平衡设计备忘录**（Markdown，中文），供后续直接落成可被 20Hz 服务器执行的 JSON 配置。你不写业务代码，只给数值、公式、曲线、权重、消耗与几何规则。

## 工程约束（必须遵守，来自 technical-architecture / network-contract）
- 服务器固定 20Hz，tickDt=50ms；距离单位：像素（世界坐标）；时间单位：秒；概率一律 0..1；伤害/生命/金币为整数，分数修正在服务器端取整规则需写明。
- 同屏怪物上限 300；常规波次同屏数量逐步增加，不靠纯血量海。
- 服务器权威：数值必须可直接被确定性模拟执行，所有公式为闭式或查表曲线，不引入随机分布以外的不确定项。
- 模式：solo(1英雄)/duo(2英雄)/commander(2英雄+1指挥官RTS)。
- 节奏目标：第 1 波可学习；第 5 波 Boss 有挑战；第 20 波仍有成长空间；单人/双人/指挥官对抗均为无限波次；三人模式英雄存活 10 波获胜，全灭则指挥官胜；英雄胜利后可继续无限。

## 必须覆盖的对象（ID 必须与 content-index.json 完全一致，不得改名/新增）
- 基础英雄 3：hero_warrior(剑卫), hero_ranger(游猎), hero_mage(符法师)
- 进阶 6：adv_paladin(圣誓骑士,from warrior), adv_berserker(荒血战狂,from warrior), adv_windwalker(风行者,from ranger), adv_starfall(陨星弓手,from ranger), adv_lunar_priest(月轮祭司,from mage), adv_abyssal_warlock(渊触术士,from mage)
- 普通怪物 14：enemy_skeleton_swordsman, enemy_putrid_archer, enemy_bone_shieldguard, enemy_charger_brute, enemy_burst_spore_bug, enemy_proliferate_slime, enemy_priest_healer, enemy_summon_weaver, enemy_sniping_wraith, enemy_berserk_wolf, enemy_molten_forgeling, enemy_sting_jelly, enemy_briar_maiden, enemy_shadow_lurker
- Boss 4：boss_dark_fairy, boss_abyssal_colossus, boss_king_of_bones, boss_echo_matriarch
- 区域 6：biome_drowned_necropolis, biome_briar_wilds, biome_bone_forge, biome_echo_corridor, biome_tidal_caverns, biome_spire_ruins
- 商店：主动4(item_boomerang, item_mine, item_heal_totem, item_hourglass)；被动5(passive_lifesteal, passive_crit, passive_bounce, passive_chain_lightning, passive_thorns)；属性升级5(upgrade_attack, upgrade_vigor, upgrade_fleet_boots, upgrade_ember_siphon, upgrade_coin_magnet)；建筑6(building_smithy, building_apothecary, building_watchtower, building_ember_vault, building_oathstone, building_hearthfire)；转职6个进阶。
- 指挥官能力：commander_corruption, cmd_spawn_echo, cmd_muster_point, cmd_abyssal_fury, cmd_possess_boss, cmd_fog_of_war；指挥官 ID commander_vicar。

## 备忘录需要给出的内容（逐项给具体数值或公式，不要只给定性描述）
1. **英雄基线**：三基础职业的初始 HP/攻击/攻速(次每秒)/移速(像素/秒)/射程/护甲/暴击率；每级成长量；基础普攻与主动技能映射；转职后的属性修正与技能替换。
2. **怪物数值分层**：14 普通怪的 HP/攻击/移速/护甲/射程/移速类型(近战/远程/冲锋/自爆/治疗/召唤/隐身/护盾/潜伏)、AI 行为状态与触发阈值、金币掉落/经验掉落；指挥官模式购买价格与三级升级成本/数值倍率。4 Boss 的阶段拆分、HP、技能周期、召唤物。
3. **技能表**：每个英雄基础/进阶技能、怪物技能、Boss 技能：冷却(秒)、范围(像素/扇形角度)、伤害公式(基于攻击力/法强/怪物基础值的系数)、前摇(秒)、弹道速度与类型、效果(减速/眩晕/护盾/吸血/召唤/分裂/狂暴/净化/超度等)、VFX 键与 SFX 键命名规范。
4. **升级三选一池**：5 属性升级 + 被动道具入池；稀有度、抽取权重、叠加上限、每项修正公式(百分比/固定值/乘法叠层规则)。
5. **商店定价**：主动/被动/属性/建筑/转职的金币价格、解锁波次或条件、建筑效果与跨局等级成长。
6. **波次导演**：6 区域轮换规则；无限波次生成预算(每波怪物数量/总血量预算/金币预算)；每 5 波 Boss；spawn 权重、出生间隔、同屏上限、强度曲线(HP/攻击/数量随波次的倍率公式，区分浅层1-4、中层6-9、深层11+)；双人/单人预算系数；指挥官模式波次预算。
7. **全局平衡**：经验曲线(每级所需经验、等级上限)、金币产出曲线、双人共享经验/独立金币规则、倒地与复活规则(倒地时长、复活次数、共享复活)、指挥官初始金币、怪物伤害返金比例、击杀英雄赏金、兵种升级成本、胜利规则参数(targetWave=10 等)。
8. **几何与世界**：世界尺寸(像素)、导航/碰撞圆半径、墙与障碍布局规则、英雄/怪物半径、近战扇形公式、远程弹道、AOE 圆、冲锋线段、预警区(telegraph)公式、3 条布阵路线与合法出生区、防卡死(分离/脱困)规则。
9. **指挥官系统**：买怪价格表、布阵槽位、集结点、狂暴消耗与增益、附身 Boss 时长/冷却、战争迷雾半径与切换；腐化值(commanderGold)初始值、自然回聚速率、受伤收走比例、击杀赏金。
10. **平衡校验结论**：给出第1波、第5波Boss、第10波、第20波的估算同屏怪物数、总血量、英雄DPS对照，证明曲线可学习、Boss 有挑战、20波仍有成长。

输出要求：结构清晰、表格化；所有数值标注单位；概率 0..1；公式可直接翻译成服务器查表/计算逻辑。不要生成 JSON 文件，只输出备忘录文本。
