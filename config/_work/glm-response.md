四份文档已读取完毕（主剧本、内容索引、技术架构、网络契约）。以下是基于剧本与 20Hz 服务器约束的完整数值与平衡设计备忘录。

---

# 《沉渊回响》配置与平衡设计备忘录 v1.0

> 适用对象：`config/heroes.json`、`monsters.json`、`skills.json`、`upgrades.json`、`shop.json`、`waves.json`、`balance.json` 七份配置的落地蓝本。
> 所有 ID 与 `content-index.json` 严格一致；不新增、不改名。数值单位：距离=像素(px)，时间=秒(s)，概率=0..1，伤害/生命/金币=整数(取整规则见 §0.2)。
> 服务器固定 20Hz，tickDt = 0.05s；所有冷却、前摇、持续时长在服务器侧折算为 tick 数：`ticks = max(1, round(时长 / 0.05))`。

## 0. 全局常量、公式与取整规则

### 0.1 伤害主公式（服务器唯一入口）

```
raw      = srcAtk × skillCoef × (crit ? critMult : 1.0)
final    = max(1, round( raw × 60 / (60 + targetArmor) ))
```

- `srcAtk`：攻击方最终攻击力（含升级/转职/增益乘区，见 §0.3）。
- `skillCoef`：技能表系数（本备忘录各表给出）。
- 暴击：`critMult = 2.0`（全局常量，含弹射/连锁衰减后的每跳独立判定）。
- 护甲常数 `k = 60`：armor=30 时减伤 33%，armor=60 时 50%，永不免疫（final 恒 ≥ 1）。
- 治疗/护盾同公式，但**不**受护甲减免：`heal = round(srcAtk × healCoef)`。

### 0.2 取整与确定性规则（必须写进服务器）

| 项 | 规则 |
|---|---|
| 伤害/治疗/护盾结算 | 结算终点一次性 round-half-up（x.5 进位），中间过程不取整 |
| 金币/经验账本 | 内部累积器保留 3 位小数；**写入 int 账本时** round-half-up |
| 冷却/前摇/持续 | 折算 tick 数：`max(1, round(t / 0.05))`，按 tick 递减 |
| 移速 | 每 tick 位移 = `ms × 0.05` px，位置 float32 写入 schema |
| 全局随机 | 房间级 LCG：`s = (s × 1664525 + 1013904223) mod 2³¹`，`u = s / 2³¹`；初始 s 由每日种子决定；**只在固定系统顺序内推进**（Movement→Combat→Drops→Economy→Upgrade/Shop→Commander→WaveDirector），保证同种子可复现 |
| 概率判定 | `hit = u < p`，u 取自上述 LCG；概率一律 0..1 |

### 0.3 攻击力乘区（加法同类，跨类相乘）

```
finalAtk = baseAtk × (1 + Σ百分比加成) + Σ固定加成
```

- 百分比加成同类**加法叠加**（多个 +12% 叠 3 层 = +36%），不同来源（升级、转职、增益）归入同一百分比池，不做逐项相乘。
- 增益/减益（如深渊之怒 +30%）也进百分比池，进入时重算 `finalAtk` 并缓存。

---

## 1. 英雄基线

### 1.1 三基础职业（1 级初始值 / 每级成长 / 上限）

| 属性 | hero_warrior 剑卫 | hero_ranger 游猎 | hero_mage 符法师 |
|---|---|---|---|
| HP | 120 / +16 每级 | 85 / +11 每级 | 70 / +9 每级 |
| 攻击 ATK | 12 / +1.1 每级 | 10 / +0.9 每级 | 14 / +1.4 每级（即法强） |
| 攻速(次/s) | 1.00 / +0.02（上限 2.0） | 1.25 / +0.03（上限 2.2） | 0.80 / +0.02（上限 1.6） |
| 移速(px/s) | 180 / +1（上限 240） | 220 / +1.2（上限 280） | 190 / +1（上限 240） |
| 射程(px) | 70（近战弧 100°） | 380 | 320 |
| 护甲 | 3 / +0.3 每级 | 1 / +0.2 每级 | 0 / +0.15 每级 |
| 暴击率 | 0.05 | 0.10 | 0.05 |
| 碰撞半径 | 16 px | 16 px | 16 px |

等级上限（局内）：**40 级**。转职要求：等级 ≥ 5 且当前波次 ≥ 4（在营地 shop 阶段执行）。

### 1.2 基础普攻与主动技能映射（详见 §3 技能表）

| 英雄 | 普攻 | 主动 1 | 主动 2 |
|---|---|---|---|
| hero_warrior | `skl_hero_warrior_auto` 弧形挥砍（主目标 1.0×，弧内其余 0.4×） | `skl_hero_warrior_shield_bash` 前推盾击 | `skl_hero_warrior_bulwark` 铁壁 |
| hero_ranger | `skl_hero_ranger_auto` 箭矢弹道 | `skl_hero_ranger_dodge_roll` 翻滚 | `skl_hero_ranger_briar_trap` 荆棘陷阱 |
| hero_mage | `skl_hero_mage_auto` 符文弹（穿透 1） | `skl_hero_mage_echo_blast` 回响冲击 | `skl_hero_mage_sigil` 烙印印记 |

### 1.3 转职属性修正（在当前面板上一次性乘算，随后成长按新基线继续）

| 进阶 ID | HP | ATK | 移速 | 攻速 | 护甲 | 暴击 | 技能替换 |
|---|---|---|---|---|---|---|---|
| adv_paladin | ×1.25 | ×1.05 | ×0.95 | ×1.0 | +3 | +0 | Q/W 替换为圣盾冲击/圣光领域 |
| adv_berserker | ×1.10 | ×1.20 | ×1.05 | ×1.0 | −1 | +0.05 | 替换为狂暴冲锋/血怒 |
| adv_windwalker | ×0.95 | ×1.00 | ×1.15 | ×1.10 | +0 | +0.05 | 替换为疾风步/风暴陷阱网 |
| adv_starfall | ×1.00 | ×1.25 | ×1.00 | ×0.90 | +0 | +0.05 | 替换为聚能箭/陨星雨 |
| adv_lunar_priest | ×1.15 | ×1.00 | ×1.00 | ×1.05 | +1 | +0 | 替换为月轮斩/月华祝福 |
| adv_abyssal_warlock | ×0.90 | ×1.35 | ×1.00 | ×1.0 | +0 | +0.05 | 替换为腐蚀洪流/影蚀召唤 |

特殊修正：warlock 每次主动施法自损 `round(2 × skillCoef)` HP（不低于 1，不致死，最低留 1 HP）；lunar_priest 治疗系数 = `0.8 × ATK` 基准。

---

## 2. 怪物数值分层

**基准值 = 第 1 波面板**。实际面板 = 基准 × 波次倍率（§6.4），全部 round 后落 int。
`expMul / goldMul` 见 §6.4；掉落 = `round(base × mul)`。

### 2.1 十四普通怪

| ID | HP | ATK | 移速 | 护甲 | 射程 | 类型 | 金币 | 经验 |
|---|---|---|---|---|---|---|---|---|
| enemy_skeleton_swordsman | 30 | 6 | 110 | 1 | 60 近战 | 近战 | 2 | 5 |
| enemy_putrid_archer | 24 | 7 | 95 | 0 | 300 | 远程(箭 520 px/s) | 3 | 6 |
| enemy_bone_shieldguard | 70 | 5 | 70 | 6 | 60 近战 | 护盾(正面) | 5 | 9 |
| enemy_charger_brute | 45 | 14 | 90(冲锋 600) | 2 | 冲锋线 | 冲锋 | 4 | 8 |
| enemy_burst_spore_bug | 16 | 20 | 60 | 0 | 自爆 r90 | 自爆 | 3 | 6 |
| enemy_proliferate_slime | 36 | 4 | 55 | 0 | 40 接触 | 分裂 | 3 | 7 |
| enemy_priest_healer | 26 | 0 | 80 | 0 | 光环 r150 | 治疗 | 6 | 10 |
| enemy_summon_weaver | 40 | 0 | 75 | 1 | — | 召唤 | 6 | 10 |
| enemy_sniping_wraith | 22 | 12 | 120 | 0 | 420 | 隐身(远程 900 px/s) | 6 | 10 |
| enemy_berserk_wolf | 20 | 5 | 160 | 0 | 50 近战 | 近战(狂暴) | 2 | 5 |
| enemy_molten_forgeling | 55 | 10 | 85 | 2 | 70 近战 | 近战(AOE) | 5 | 9 |
| enemy_sting_jelly | 28 | 9 | 70 | 0 | 电击 r110 | 潜伏(周期 AOE) | 4 | 8 |
| enemy_briar_maiden | 34+盾30 | 6 | 65 | 0 | 90 | 护盾(缠绕) | 5 | 9 |
| enemy_shadow_lurker | 30 | 8(背刺 2.5×=20) | 140 | 0 | 50 近战 | 潜伏(背刺) | 7 | 12 |

### 2.2 AI 行为状态与触发阈值（状态机字段供 monsters.json 的 behavior 段）

| ID | 状态机 | 触发阈值 |
|---|---|---|
| skeleton_swordsman | chase→attack | dist ≤ 60 进 attack；CD 1.6s；3 只以上呈包围位（目标方位 ±35° 分摊） |
| putrid_archer | keep-range→shoot→kite | 理想距离 260；dist < 160 后移（移速 ×0.6）；射击 CD 2.2s |
| bone_shieldguard | block-advance | 朝向 ±60° 扇面受伤 ×0.40（乘区）；侧后全额；被眩晕 1.2s 后丢失举盾 3s |
| charger_brute | stalk→windup→charge→recover | dist ≤ 420 进 windup 0.9s（telegraph 线段，长 480、宽 44）；冲锋最长 480px 或撞墙；命中 1.8×ATK + 击退 100px；recover 硬直 1.2s |
| burst_spore_bug | crawl→swell→burst | dist ≤ 80 进 swell 1.2s（可被打死打断）；burst：r90、1.0×基准 20 伤 + 减速 0.3 持续 2s |
| proliferate_slime | crawl | 死亡分裂 2 只小泥（HP 10、ATK 2、移速 70、不再分裂）；被“净化/超度”类命中直接消散 |
| priest_healer | hold-rear→heal | 站位在友军后排（距最近友军 120–180）；光环 r150 每秒回 8 HP（受治疗怪上限其 maxHp）；被“驱散”命中光环熄灭 4s |
| summon_weaver | cast-loop | 每 6s 读条 3s 召 2 只影蚀仔（HP 12/ATK 3/近战/存活 20s）；读条被打断（受击 ≥ 15 伤）进入 2s 硬直 |
| sniping_wraith | stealth→aim→fire | 隐身（alpha 0.25）；显形条件：受击，或 aim 时（aim 1.0s telegraph）；射击 CD 4s |
| berserk_wolf | pack-chase | HP < 0.40 狂暴：移速 220、攻击 CD 1.2s→0.7s；头狼（每群 1 只，HP ×1.5）死亡使同群狂性驱散 3s |
| molten_forgeling | chase→smash | CD 3.5s 重锤：r80 AOE 1.5×ATK + 落点熔沟（r60，2s，8 伤/s） |
| sting_jelly | drift→pulse | 绕最近英雄盘旋（半径 220）；每 5s 电击：r110，9 伤 + 减速 0.2 持续 1s |
| briar_maiden | shielded-hold→entangle | 荆棘盾 30 点吸收（不受护甲公式，先扣盾）；破盾后开始追击；接触 90px 内缠绕：减速 0.4、3 伤/s |
| shadow_lurker | wall-hug→mark→backstab | 贴墙（距墙 ≤ 60）移动；脱离任一英雄视野（> 520px 或被遮挡）3s 后获得背刺标记；下次接近 100px 内背刺 2.5×ATK，随后 5s 内正面伤害承受 ×1.5（弱势） |

**AI 通用规则**：索敌 = 半径 700px 内最近英雄；超出则向营地/集结点移动；同屏 AI 更新按 tick 分桶（每 tick 只完整决策 1/3 怪物，位置每 tick 积分），保证 300 只时 tick ≤ 15ms。

**深层词条（波次 ≥ 11 精英怪 15% 概率附加，各互斥）**：侵蚀（ATK ×1.15）/ 迅捷（移速 ×1.20）/ 裂变（死亡分裂 2 只 50% HP 同种小体，仅一次）。

### 2.3 指挥官模式购买价格与三级升级

| ID | 买价 | 升 2 级价 | 升 3 级价 | L2 倍率 | L3 倍率 |
|---|---|---|---|---|---|
| enemy_skeleton_swordsman | 8 | 6 | 10 | HP×1.25/ATK×1.20 | HP×1.60/ATK×1.50 |
| enemy_putrid_archer | 12 | 10 | 16 | 同上 | 同上 |
| enemy_bone_shieldguard | 16 | 13 | 21 | 同上 | 同上 |
| enemy_charger_brute | 20 | 16 | 26 | 同上 | 同上 |
| enemy_burst_spore_bug | 10 | 8 | 13 | 同上 | 同上 |
| enemy_proliferate_slime | 9 | 7 | 12 | 同上 | 同上 |
| enemy_priest_healer | 22 | 18 | 29 | 同上 | 同上 |
| enemy_summon_weaver | 26 | 21 | 34 | 同上 | 同上 |
| enemy_sniping_wraith | 24 | 19 | 31 | 同上 | 同上 |
| enemy_berserk_wolf | 11 | 9 | 14 | 同上 | 同上 |
| enemy_molten_forgeling | 25 | 20 | 33 | 同上 | 同上 |
| enemy_sting_jelly | 18 | 14 | 23 | 同上 | 同上 |
| enemy_briar_maiden | 20 | 16 | 26 | 同上 | 同上 |
| enemy_shadow_lurker | 28 | 22 | 36 | 同上 | 同上 |

- 升级作用于“该类型的后续购买 + 场上已部署单位”（即时重算面板）。
- 面板 = 基准 × 波次倍率(§6.4) × 指挥官等级倍率（乘法相乘，双重放大是刻意的对抗压力）。

### 2.4 四 Boss

Boss 面板公式：`bossHp = baseHp × bossHpMul(w)`，`bossHpMul(w) = 1.9^((w−5)/5)`（w=5 时 1.0，每 +5 波 ×1.9）。ATK 使用 `atkMul(w)`（§6.4）。出场波次表见 §6.3。

| ID | baseHp | ATK | 移速 | 护甲 | 半径 | 出场 |
|---|---|---|---|---|---|---|
| boss_dark_fairy | 4200 | 14 | 130（浮空，无视地形碰撞） | 2 | 40 | w5 类 |
| boss_abyssal_colossus | 5400 | 18 | 60 | 8 | 56 | w5/w10 类 |
| boss_king_of_bones | 5000 | 16 | 80 | 4 | 48 | w5/w10 类 |
| boss_echo_matriarch | 6800 | 20 | 110 | 3 | 44 | w15+ 优先 |

**阶段拆分（HP 百分比切换，切阶段清当前施法队列）：**

**boss_dark_fairy**
- P1（HP > 70%）巡舞：绕场螺旋漂移；每 4s 孢子弹幕：12 发扇形 120°，每发 0.8×ATK，弹速 380 px/s；每 10s 召唤 3 只 enemy_burst_spore_bug（计入同屏 300 上限）。
- P2（70% → 50%）落光：悬停；每 6s 扇形 90° 光雨：5 波 × 0.6×ATK，每波落点预警 0.8s（telegraph 圆 r40），光斑存留 3s（10 伤/s 站上）。
- P3（≤ 50%）枯林合拢：每 20s 荆棘墙外扩一次（可活动半径 −15%，墙为环形碰撞体）；同时召唤 6 只蜂群护卫（用 enemy_berserk_wolf 面板，蜂群贴身）。

**boss_abyssal_colossus**
- P1（HP > 75%）捶地：每 7s 双臂砸地：环形冲击波从 r60 扩到 r220，扩散速度 320 px/s，命中 1.5×ATK + 击退 60px；每次捶地在随机位置生成 1 块熔沟地形（r50，3s，8 伤/s）。
- P2（≤ 75%）甲片墙：每 15s 召 4 只 enemy_bone_shieldguard，沿直线排成盾墙（间距 80px）向英雄推进。
- P3（≤ 50%）解体重聚：进入 12s 无敌状态，甲片散射为 10 个弹幕源（每 2s 各发 1 发 0.6×ATK，弹速 300）；**核心暴露**（半径 12px，固定在场地中心），核心承伤 ×2；重组后 ATK ×1.3。

**boss_king_of_bones**
- P1（HP > 66%）骨潮：每 8s 召 4 只 enemy_skeleton_swordsman + 2 只 enemy_putrid_archer（场上召唤物上限 40）。
- P2（≤ 66%）骨矛阵列：每 12s 升起 3 道骨矛墙（线段长 400、宽 30、随机朝向穿过中心，预警 0.9s），命中 1.8×ATK + 眩晕 0.5s。
- P3（≤ 50%）王名：先 8s “骨兵迟疑”（己方小怪 ATK/移速 ×0.5），随后读条 6s 号令（全场己方小怪 ATK ×1.3、移速 ×1.2，持续 6s）；**读条期间对 Boss 造成 ≥ 8% maxHp 伤害则打断**并眩晕 Boss 3s。

**boss_echo_matriarch**
- P1（HP > 60%）镜像：每 5s 复制一名在场英雄的基础技能以回声版本释放（伤害系数 ×1.2，施法者 ATK 用 Boss 自身 ATK）。
- P2（60% → 30%）叠层：每 9s 轮流使用前三个 Boss 的机制之一（光雨 / 骨矛墙 / 环形冲击波，参数同原 Boss P2，伤害用 Matriarch ATK）。
- P3（≤ 30%）真名显露（余辉 ≥ 阈值时，否则停留在 P2 循环）：显形，每 4s 全场环形弹幕 16 发 × 0.7×ATK（弹速 420）；击破掉落本轮最完整轮回残页（余辉 +10）。

Boss 掉落：金币 `round(120 × bossHpMul(w))`，经验 `round(400 × bossHpMul(w))`，余辉 +3。

---

## 3. 技能表

命名规范：
- 技能 ID：`skl_<ownerId>_<name>`；怪物技能 `skl_<enemyId>_<name>`；Boss `skl_<bossId>_<name>`；道具主动 `skl_<itemId>`；指挥官 `cmd_*`（契约已定）。
- VFX 键：`vfx_<skillId>_<phase>`，phase ∈ {cast, hit, loop, trail}；未指定 phase 时默认整段。
- SFX 键：`sfx_<skillId>_<phase>`，同上。
- 所有伤害公式 = `ATK × coef`，走 §0.1 主公式；“命中”指 §8 几何判定。

### 3.1 英雄技能（基础 6 + 进阶 12）

| 技能 ID | 归属 | CD(s) | 前摇(s) | 范围 | 伤害 | 弹道 | 效果 |
|---|---|---|---|---|---|---|---|
| skl_hero_warrior_auto | 剑卫 | 攻速节拍 | 0.15 | 弧 100°，r 70 | 1.0×/0.4×溅射 | 即时 | — |
| skl_hero_warrior_shield_bash | 剑卫 | 6 | 0.25 | 弧 90°，r 110 | 1.8× | 即时 | 眩晕 0.8s，击退 120px（0.2s 内） |
| skl_hero_warrior_bulwark | 剑卫 | 14 | 0.2 | 自身 | — | — | 护盾 round(3×ATK)，4s；期间受伤 ×0.8 |
| skl_hero_ranger_auto | 游猎 | 攻速节拍 | 0.1 | 直线 | 1.0× | 720 px/s，命中半径 8 | — |
| skl_hero_ranger_dodge_roll | 游猎 | 5 | 0 | 位移 200px | — | — | 0.25s 无敌；下一击 +50%（一次） |
| skl_hero_ranger_briar_trap | 游猎 | 10 | 0.3 | 触发 r40 / 爆炸 r60 | 1.5× | — | 定身 1.2s；场上限 3 个，存活 12s |
| skl_hero_mage_auto | 符法师 | 攻速节拍 | 0.2 | 直线 | 1.0× | 560 px/s，穿透 1 | — |
| skl_hero_mage_echo_blast | 符法师 | 5 | 0.3 | 目标点 AOE r90 | 1.6× | 指向施放 | 减速 0.3，2s |
| skl_hero_mage_sigil | 符法师 | 12 | 0.4 | 目标区 r70，持续 4s | 0.5×/s | — | 印记 3 层引爆：2.0× AOE r70 |
| skl_adv_paladin_oath_shield | 圣誓骑士 | 6 | 0.25 | 弧 90°，r 120 | 1.8× | 即时 | 眩晕 1.2s；给 400px 内队友护盾 round(2×ATK) |
| skl_adv_paladin_sanctuary | 圣誓骑士 | 16 | 0.4 | r140（以自身为中心） | — | — | 5s 内队友受伤 ×0.75 |
| skl_adv_berserker_rampage_charge | 荒血战狂 | 7 | 0.2 | 冲锋 300px 线 | 2.2×（路径全部） | 冲锋体 | 命中回 5% maxHp |
| skl_adv_berserker_bloodrage | 荒血战狂 | 15 | 0.3 | 自身 | — | — | 8s：攻速 +40%、受伤 +15%；击杀回 8% maxHp |
| skl_adv_windwalker_wind_step | 风行者 | 3 | 0 | 位移 240px | 0.8×（路径） | 冲锋体 | 路径留风刃（0.5s 判定） |
| skl_adv_windwalker_gale_web | 风行者 | 11 | 0.3 | 目标区 r120 | 0.6×/s，3s | — | 区域内敌方减速 0.35 |
| skl_adv_starfall_charged_shot | 陨星弓手 | 8 | 蓄力 1.2（可提前 0.4 放） | 直线全穿透 | 3.5× | 900 px/s | 蓄满穿∞目标 |
| skl_adv_starfall_meteor_rain | 陨星弓手 | 14 | 0.5 | 目标圆 r120 | 8 波×0.6×（2s 内） | 落点 telegraph 0.6s | — |
| skl_adv_lunar_priest_moon_slash | 月轮祭司 | 6 | 0.3 | 弧 120°，r 130 | 1.8× | 即时 | 对 HP<30% 非Boss怪直接超度（击杀） |
| skl_adv_lunar_priest_moonwell | 月轮祭司 | 15 | 0.4 | r130，5s | 治疗 0.5×ATK/s | — | 净化 1 个减益/次进入 |
| skl_adv_abyssal_warlock_corruption_torrent | 渊触术士 | 6 | 0.3 | 目标 AOE r100 | 2.2× | 即时 | 腐化：护甲 −10，4s |
| skl_adv_abyssal_warlock_summon_shade | 渊触术士 | 18 | 0.8 | 目标点 | — | — | 召 2 影蚀体（HP 40+5×等级，ATK 0.5×自身，近战，15s） |

### 3.2 怪物/Boss 技能已在 §2.2、§2.4 给出（CD、范围、系数、telegraph 时长均含）。补充键示例：`skl_enemy_charger_brute_charge`、`skl_boss_dark_fairy_spore_volley`。

### 3.3 道具主动技能（商店购买后绑定，全英雄通用键位）

| 技能 ID | CD(s) | 参数 |
|---|---|---|
| skl_item_boomerang | 8 | 往返两段各 1.2×ATK，直线 320px，去 520 px/s / 回 640 px/s |
| skl_item_mine | 12 | 布置（触发 r50 或延时 2.5s）；爆炸 r90：2.0×ATK + 眩晕 1s；场上限 3 |
| skl_item_heal_totem | 30 | r130，8s，每秒回复 round(5 + 2%maxHp) |
| skl_item_hourglass | 60 | 4s：全体敌方 timeScale 0.45（移速/攻速/弹速/技能 CD 流速全乘 0.45，服务器统一实现） |

---

## 4. 升级三选一池（upgrade-offers 掷池）

**掷取规则**：升级触发时从池内不放回加权抽 3 个；已达叠加上限的条目先剔除；稀有度权重：common 100 / rare 40。使用房间 LCG（§0.2），同种子可复现。

| ID | 稀有度 | 权重 | 叠加上限 | 修正（每层） |
|---|---|---|---|---|
| upgrade_attack | common | 100 | 8 | ATK +12%（加法叠层） |
| upgrade_vigor | common | 100 | 8 | maxHp +12%（加法叠层），当次回复差值 |
| upgrade_fleet_boots | common | 100 | 6 | 移速 +8%（加法叠层，仍受上限钳制） |
| upgrade_ember_siphon | common | 100 | 5 | 经验获取 +15%（加法叠层） |
| upgrade_coin_magnet | common | 100 | 5 | 金币获取 +12%（加法）；拾取半径 +40px（固定值叠层） |
| passive_lifesteal | rare | 40 | 3 | 吸血 +6%（对造成的 final 伤害） |
| passive_crit | rare | 40 | 4 | 暴击率 +7%（0.05+0.28 封顶 0.33） |
| passive_bounce | rare | 40 | 2 | 远程普攻弹射 +1 次；弹射伤害 ×0.65 每跳 |
| passive_chain_lightning | rare | 40 | 3 | 命中 25% 概率连锁最近 2 个目标 60% 伤害（闪电即时，r 250 寻的）；每层 +15% 概率 +1 目标 |
| passive_thorns | rare | 40 | 3 | 反伤 round(8 + 15%×受击前减免值)，r 90 AOE |

叠层规则统一：**百分比同类加法相加后一次性乘；固定值直接累加；乘区互斥（不同字段各自独立计算）**。被动对技能弹道同样生效（bounce/chain 作用于弹道命中与近战命中）。

---

## 5. 商店定价（shop.json 蓝本）

### 5.1 局内货架（每波休息页刷新，每日种子一致）

| 条目 | 价格(金币) | 解锁条件 |
|---|---|---|
| item_boomerang / item_mine / item_heal_totem / item_hourglass | 60 / 55 / 70 / 90 | wave ≥ 1 / 2 / 1 / 4 |
| passive_lifesteal / crit / bounce / chain_lightning / thorns | 80 / 80 / 75 / 85 / 70 | wave ≥ 3（被动货架 wave3 起出现） |
| upgrade_*（5 项属性升级） | 首次 50，之后每次 +15（该项已有 n 层则 50+15n） | wave ≥ 1 |
| 转职（6 选 1，对应本职业） | 240 | 等级 ≥ 5 且 wave ≥ 4；building_oathstone 每级 −7% |

主动道具同种限购 1；被动可重复购买但受叠加上限。

### 5.2 建筑（跨局保留，等级 0–3）

| 建筑 | L1 / L2 / L3 价格 | 每级局内效果 |
|---|---|---|
| building_smithy | 250 / 450 / 750 | 开局 ATK +4%×L；转职时额外 +5%×L |
| building_apothecary | 250 / 450 / 750 | 开局 maxHp +3%×L；每波开始回复 2%×L maxHp |
| building_watchtower | 280 / 500 / 840 | 开局护盾 20×L；援护：每 3s 射击 r500 内最近怪 6×L 伤（弹速 800） |
| building_ember_vault | 320 / 560 / 900 | 金币获取 +5%×L |
| building_oathstone | 260 / 470 / 800 | 转职价 −7%×L；paladin/lunar 转职后护甲 +1×L |
| building_hearthfire | 自带 L1；局内升级 150 / 300 | L2：局内共享复活 +1；L3：休息页时长 +8s |

（hearthfire 基础功能：休息页 HP/技能/道具 CD 回满，免费。）

---

## 6. 波次导演（waves.json 蓝本）

### 6.1 区域轮换规则

1. 开局：种子从 {biome_drowned_necropolis, biome_briar_wilds} 抽 2 个作为波 1–4 舞台（波 1/3 用 A，2/4 用 B）。
2. 波 6 起：相邻沉积层可混合——每波 30% 概率（LCG）从相邻区域表混入 25% 怪位；biome_bone_forge 与 biome_tidal_caverns 进入常规池。
3. 波 11 起：biome_echo_corridor、biome_spire_ruins 进入池且权重 ×1.5（深层加密）。
4. Boss 波（w%5==0）：强制切换为该 Boss 的关联区域（boss link 表）。
5. 波 20 后：轮换池偏向渊顶废墟（权重 ×2），Boss 获得“渊心侵蚀”词条（ATK ×1.1，HP ×1.1）。

### 6.2 生成预算（baseFactor：solo 1.0 / duo 1.6 / commander 1.1）

```
countBudget(w) = round( (10 + 3.2×(w−1)) × baseFactor )         // 波次总出怪数
concurrentCap(w) = min( 300, round( (16 + 8×(w−1)) × baseFactor^0.75 ) )
spawnInterval(w) = max(0.3, 1.4 − 0.05×(w−1))  秒
goldBudget(w) = round( (30 + 8×(w−1)) × goldFactor )            // goldFactor: solo 1.0 / duo 1.5 / commander 0.85
hpBudget(w)  = countBudget × 平均基准HP × hpMul(w)               // 校验用，不直接驱动
```

- 波次清空奖励：`round(10 + 4×(w−1))` 金币（duo 均分给两人）。
- Boss 波：countBudget × 0.35 作为护卫怪，spawnInterval × 1.5，Boss 于开波 3s 后入场（先播 5s 预告）。
- 深层（w ≥ 11）若 countBudget 使 concurrentCap 触顶 300，超出部分转为精英词条率 +10%（密度换质量）。

### 6.3 Boss 出场表（每 5 波）

| 波次 | Boss |
|---|---|
| w5 | 种子从 {boss_king_of_bones, boss_dark_fairy, boss_abyssal_colossus} 抽 1 |
| w10 | 上表剩余 2 个中种子抽 1 |
| w15 | 余下 1 个 |
| w20 及以后 | boss_echo_matriarch 优先（若余辉 < 阈值 20，则按 w5 顺序循环） |

### 6.4 强度曲线（分浅层/中层/深层，闭式分段）

```
hpMul(w):   w≤4  : 1 + 0.10×(w−1)                 // w4 = 1.30
            5≤w≤10: 1.30 × 1.08^(w−4)             // w5=1.398, w10=2.06
            w≥11 : 2.20 × 1.055^(w−10)            // w11=2.32, w20=3.75（对 w10 的 7% 断层是深层刻度）
atkMul(w):  w≤4  : 1 + 0.06×(w−1)                 // w4 = 1.18
            5≤w≤10: 1.18 × 1.04^(w−4)             // w10 = 1.495
            w≥11 : 1.46 × 1.025^(w−10)            // w20 = 1.87
expMul(w):  1 + 0.12×(w−1)，上限 4.0
goldMul(w): 1 + 0.08×(w−1)，上限 3.0
```

### 6.5 spawn 权重（按区域 spawn_tendency，权重供加权抽取）

| 区域 | 权重表（怪:权重） |
|---|---|
| biome_drowned_necropolis | skeleton 40, putrid_archer 25, shieldguard 20, slime 15 |
| biome_briar_wilds | wolf 30, charger 20, spore_bug 15, priest_healer 10(w≥6), briar_maiden 15(w≥3) |
| biome_bone_forge | shieldguard 35, molten_forgeling 30, skeleton 35 |
| biome_echo_corridor | slime 25, weaver 20(w≥7), wraith 25(w≥8), lurker 20(w≥9) |
| biome_tidal_caverns | sting_jelly 35, spore_bug 25, charger 25, wraith 15(w≥8) |
| biome_spire_ruins | wraith 40, lurker 40, shieldguard 20 |

精英怪数量钳制：priest_healer ≤ 1+floor(w/6)；weaver ≤ 2；lurker ≤ 3。混合波时按两区域权重各取 50%。

---

## 7. 全局平衡（balance.json 蓝本）

| 参数 | 值 | 说明 |
|---|---|---|
| expToNext(n) | round(24 × n^1.30) | n = 当前等级；L1→2 需 24 |
| 等级上限 | 40 | 局内 |
| 经验规则（duo） | **共享**：每杀全额经验两人各得 | 记忆共享 |
| 金币规则（duo） | **独立**：拾取归拾取者；击杀金币归最后一击者；波次清空奖励均分 | 契约 `heroGold` 为每人账本 |
| 倒地时长 | 20s | HP=0 → 倒地（duo/commander）；solo 无倒地直接判负 |
| 复活读条 | 3s | 队友贴身按住；被眩晕/击退打断 |
| 复活次数 | 共享池：solo — / duo 3 / commander 2 | hearthfire L2 +1 |
| 复活状态 | HP 50%，无敌 2s | — |
| 全灭判负 | 所有英雄 HP=0（倒地中不算死，倒地计时归零算死） | endReason = all_heroes_dead |
| 指挥官初始腐化值 | 100 | commanderGold |
| 伤害返金比例 | 0.35（累积器，取整入账） | 指挥官收入 |
| 击杀英雄赏金 | 180 | 指挥官收入 |
| 指挥官自然回聚 | 3/s（仅 playing 阶段） | — |
| 兵种升级 | 见 §2.3（三级） | — |
| targetWave | 10（commander 模式） | 英雄撑过第 10 波清空 → heroes 胜（survived_target_wave），胜利后可选继续无限；solo/duo 无限无胜利判定，仅记录 |
| 波间休息 | 25s（w<5）/ 35s（w≥5） | 含 upgrade/shop 阶段 |
| 拾取 | 金币拾取半径 60px（磁石每层 +40） | 掉落存活 20s |
| 掉落物 | 10% 概率残页/缰绳/甲片/孢子（各怪叙事对应物），仅计余辉与图鉴，不进战斗数值 | — |

---

## 8. 几何与世界

| 项 | 值 |
|---|---|
| 世界尺寸 | 2560 × 1600 px（矩形边界） |
| 墙厚 | 40 px 环形不可通行带 |
| 障碍 | 每区域 8–14 个圆形障碍（r 30–80），最小间距 160px，距出生区 ≥ 300px，按种子布点 |
| 英雄半径 | 16 px；怪物 10–14（charger/forgeling/shieldguard 16–18）；Boss 40–56；掉落 8 |
| 近战扇形 | dist(a,b) ≤ range + rA + rB **且** 朝向角差 ≤ halfArc |
| 远程弹道 | 线性飞行，命中 = dist(弹,目标) ≤ rT + 4；存活 ≤ 2s 或出界销毁；被障碍（圆）遮挡即销毁 |
| AOE 圆 | dist(center,target) ≤ r + rT |
| 冲锋线段 | 目标到线段的最短距离 ≤ 宽/2 + rT（线段由起点+方向+长度定义） |
| telegraph | 纯视觉 + 服务器同时刻结算：预警显示 T_tele 秒后在同几何区域结算伤害；预警体不阻挡移动 |
| 3 条布阵路线 | lane0: y ∈ [120,280]；lane1: y ∈ [680,920]；lane2: y ∈ [1320,1480]；怪物沿 lane 向左侧营地推进 |
| 合法出生区（敌方） | 右侧三个 400×240 矩形：x ∈ [2120,2520] 交各 lane；指挥官布阵仅可放在此区 |
| 英雄出生区 | x ∈ [200,600], y ∈ [640,960]；营地（篝火）位于 (400,800) |
| 防卡死·分离 | 每 tick：两实体 dist < rA+rB → 各推开 overlap/2（0.5s 内最多解 4 对/实体）；贴墙 clamp |
| 防卡死·脱困 | 实体 2s 内位移 < 8px 且有目标 → 触发脱困 1s：与同队碰撞半径按 ×0.2 计（可穿过队友），并沿障碍切向滑动 |

---

## 9. 指挥官系统（commander_vicar）

### 9.1 腐化值（commanderGold 账本）

| 项 | 值 |
|---|---|
| 初始 | 100 |
| 自然回聚 | +3/s（playing 阶段，boss 波 ×1.5） |
| 受伤收走 | 英雄每受 1 点 final 伤害 → +0.35（累积器） |
| 击杀赏金 | +180/英雄 |
| 附身 Boss 期间被击杀 | 英雄方 +100 金（补偿） |
| 上限 | 999 |

### 9.2 能力参数

| 能力 | 消耗 | CD | 参数 |
|---|---|---|---|
| cmd_spawn_echo | 怪价（§2.3） | 无（受 2 次/s 速率上限） | 投放至布阵槽 |
| cmd_muster_point | 0 | 8s | 标记点半径 260px 内己方单位前往集结；持续到替换 |
| cmd_abyssal_fury | 60 | 45s | 全场己方 10s：ATK +30%、移速 +25%、攻速 +20% |
| cmd_possess_boss | 80 | 75s | 仅 Boss 波；附身 20s，Boss 面板 ×1.2，玩家操控技能 |
| cmd_fog_of_war | 0 | 切换 5s | 关（默认）：代理全图视野；开：己方单位视野 r 320，英雄视野 r 420；迷雾只影响双方客户端视野，不影响服务器模拟 |
| commander_corruption | — | — | 资源条本体 |

### 9.3 布阵与人口

- 布阵槽位：3 lane × 8 slot = 24 个待部署位；deploy-formation 提交后怪物进入 AI（沿 lane 推进，遇英雄 700px 转向索敌）。
- 人口上限：`25 + 2×(w−1)`，上限 90（远低于 300 同屏硬顶，对抗压力靠质量与波次倍率）。
- 兵种升级与价格见 §2.3；购买/升级即时生效并广播 `commander-catalog`。

---

## 10. 平衡校验结论

估算口径：英雄 DPS 含普攻 + 技能循环 + 已购升级；duo 团队 DPS = 两人之和（取 warrior+ranger 典型组合，各约一半）。

| 波次 | 同屏怪数(峰值) | 怪物总有效 HP | 英雄方参考 | 判定 |
|---|---|---|---|---|
| **w1 (solo)** | 10（cap 16） | ≈ 280（10×均值 28） | L1 单人 DPS ≈ 15；清波 20–30s | ✅ 可学习：数量少、telegraph 充分（0.9–1.2s）、单体 3–4 刀死 |
| **w5 Boss (duo)** | Boss + ≈8 护卫 | Boss 4200 + 护卫 ≈ 700 | L6–7 团队 DPS ≈ 90–110；战斗 45–60s | ✅ 有挑战：Boss 需 5 阶段走位，DPS 不足会被光雨/弹幕磨死；翻车点在 P3 荆棘压缩 |
| **w10 (duo)** | ≈ 39（cap 88，压力峰值 ~60） | ≈ 3400 + 精英 | L11–12 团队 DPS ≈ 170–220；清波 25–40s | ✅ 中层检验：治疗/召唤怪必须集火，否则有效 HP 上浮 40%+ |
| **w20 (duo)** | ≈ 71（cap 168，压力峰值 ~120） | ≈ 10600 + Boss | L18–20 团队 DPS ≈ 350–500（3–4 条被动 + 转职）；清波 30–45s | ✅ 仍有成长：hpMul(w25)=4.90 vs 英雄尚有 2 个被动满层 + 等级 + 建筑跨局空间；同屏距 300 硬顶尚余 45% 余量（R-3 性能预算成立） |

**曲线闭合性检查**：
1. 攻击倍率(×1.87@w20) 增长慢于 HP 倍率(×3.75@w20)，缺口由英雄转职（×1.2–1.35）+ 升级叠层（最高 ×1.96）+ 等级成长（+11–17 ATK）补齐，20 波后成长空间来自 L20→40 级、被动满层、建筑 L2/L3。
2. 金币闭合：solo 累计 w1–5 ≈ 470 金，可负担 1 被动 + 2 升级 + 转职 240，无滞胀；w10 累计 ≈ 1400，进入建筑/道具循环。
3. 经验闭合：expMul 保证 w10 ≈ L11、w20 ≈ L19（duo 共享不加速等级，防止碾压）。
4. 指挥官经济闭合：初始 100 + 回聚 3/s + 返金 0.35 → 前 60s 约可维持 20–28 人口投放，与英雄 w1–3 DPS 匹配；英雄方 targetWave=10 需在指挥官人口（45@w10）压力下存活，胜负张力落在复活池（2 次）与倒地 20s。

---

以上即全部数值蓝本：公式均为闭式或分段查表，概率 0..1，取整与 tick 折算规则统一在 §0，可直接翻译为 `config/` 下七份 JSON 的字段结构。如需我先落某一份数值最密的表（如 `monsters.json` 的行为字段映射），告诉我即可。
