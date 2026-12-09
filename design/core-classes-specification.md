# 《沉渊回响》四大核心职业设计规格书 (Core Classes Specification)

> **版本**：v1.2.0  
> **适用项目**：Echoes of the Deep (`echoes_of_the_deep`)  
> **引擎架构**：Colyseus 权威服务端 (20 Hz / 50ms 固定仿真周期) + Canvas 2D / 像素渲染管线  
> **文档定位**：全量职业底层数值模型、技能协议、状态机与网络事件规范，供程序、关卡、策划与动效对齐。

---

## 目录
1. [全局底层系统与数值数学模型](#1-全局底层系统与数值数学模型)
2. [四大核心职业全景矩阵](#2-四大核心职业全景矩阵)
3. [战士 (Warrior / 剑卫 — `hero_warrior`)](#3-战士-warrior--剑卫--hero_warrior)
4. [刺客 (Assassin / 残月刺客 — `hero_assassin`)](#4-刺客-assassin--残月刺客--hero_assassin)
5. [游侠 (Ranger / 游猎 — `hero_ranger`)](#5-游侠-ranger--游猎--hero_ranger)
6. [法师 (Mage / 符法师 — `hero_mage`)](#6-法师-mage--符法师--hero_mage)
7. [技能配置清单与 JSON 规范 (Schema Mirror)](#7-技能配置清单与-json-规范-schema-mirror)
8. [网络协议与战斗事件字典](#8-网络协议与战斗事件字典)

---

## 1. 全局底层系统与数值数学模型

### 1.1 时间与坐标体系
- **服务器仿真频率**：$f = 20\text{ Hz}$，单个仿真 Tick 时长 $\Delta t = 0.05\text{ s} = 50\text{ ms}$。
- **冷却时间换算规则**：
  $$\text{Ticks} = \max\left(1, \text{roundHalfUp}\left(\frac{T_{\text{sec}}}{0.05}\right)\right)$$
- **冷却缩减 (CDR) 结算公式**：
  $$T_{\text{effective}} = \max\left(0.35 \times T_{\text{base}}, T_{\text{base}} \times (1 - \text{CDR})\right)$$
  *(系统设定的全局 CDR 上限为 $65\%$，即最低冷却系数下限为 $0.35$)*。
- **战场物理边界**：有效活动区域为 $X \in [40, 2520]\text{ px}, Y \in [40, 1560]\text{ px}$，阻挡外围设 $40\text{ px}$ 碰撞带。

### 1.2 权威伤害结算与破甲公式 (Damage Model)
```
[攻击方面板 ATK] × [技能倍率 Coef] × [暴击判定 ? 暴击倍率 : 1.0] × [背击/潜行/蓄力乘区]
                                  │
                             (原始伤害 raw)
                                  │
                                  ▼
[目标护甲 TargetArmor] ──> [破甲削减 effectiveArmor] ──> [减伤系数 armorK / (armorK + effectiveArmor)]
                                  │
                                  ▼
                      [最终减免伤害 FinalDamage] ──> [斩杀判定 ExecuteBonus]
```

1. **破甲后有效护甲计算**：
   $$\text{Armor}_{\text{effective}} = \max\left(0, \text{TargetArmor} \times (1 - \text{Shred}_{\%}) - \text{FlatPen}\right)$$
2. **原始伤害 (Raw Damage)**：
   $$\text{Damage}_{\text{raw}} = \text{ATK}_{\text{final}} \times \text{SkillCoef} \times (\text{isCrit} ? \text{CritMult} : 1.0) \times \prod \text{Multipliers}$$
3. **护甲承伤乘区 ($K_{\text{armor}} = 60$)**：
   $$\text{MitigationFactor} = \frac{60}{60 + \text{Armor}_{\text{effective}}}$$
4. **最终结算伤害**：
   $$\text{Damage}_{\text{final}} = \max\left(1, \text{roundHalfUp}(\text{Damage}_{\text{raw}} \times \text{MitigationFactor})\right)$$
5. **斩杀修正乘区**（目标生命百分比 $\le 40\%$ 时生效）：
   $$\text{Damage}_{\text{executed}} = \text{roundHalfUp}\left(\text{Damage}_{\text{final}} \times (1 + \text{ExecuteBonus})\right)$$

### 1.3 充能位移系统 (Dash Charges Pipeline)
- **充能状态数据结构**：每个拥有位移充能的职业在 `stateData` 中维护：
  - `currentCharges`: 当前可用充能次数，整数 $C \in [0, C_{\max}]$。
  - `rechargeTimer`: 充能积累秒数 $t_{\text{refill}} \in [0, T_{\text{recharge}}]$。
  - `dashGCD`: 防止瞬发误触的双击内部公共冷却，固定为 $0.25\text{ s}$ (5 Ticks)。
- **每 Tick 状态迭代算法**：
  ```ts
  if (currentCharges < maxCharges) {
    rechargeTimer += dtSec;
    if (rechargeTimer >= rechargeDuration) {
      currentCharges++;
      rechargeTimer -= rechargeDuration;
    }
  } else {
    rechargeTimer = 0;
  }
  ```
- **位移物理步进**：位移瞬时按方向向量 $(\hat{n}_x, \hat{n}_y)$ 投射：
  $$X_{t+1} = \text{clamp}(X_t + \hat{n}_x \cdot \text{DashDist}, 40, 2520)$$
  $$Y_{t+1} = \text{clamp}(Y_t + \hat{n}_y \cdot \text{DashDist}, 40, 1560)$$
  位移期间附加无敌帧 (`invulnerable = true`)，持续 $t_{\text{iframe}}$。

---

## 2. 四大核心职业全景矩阵

| 职业 (ID) | 武器与战斗风格 | 核心防御/位移特色 | 充能层数 | 充能CD | 基础HP | 基础ATK | 攻速 (h/s) | 基础移速 | 基础护甲 | 基础暴击 | 碰撞半径 |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **战士** (`hero_warrior`) | 阔剑与重盾，重装阵地与招架反制 | 架盾70%减伤，0.35s完美弹反，破势反击 | **2 充能** | **4.5s** (90t) | 120 | 12 | 1.75 | 185 px/s | 3 | 5% | 16 px |
| **刺客** (`hero_assassin`) | 疾风双匕，潜伏刺杀与影遁穿梭 | 5.0s潜行隐身/脱战，首击3.0x伏击暴击 | **3 充能** | **3.0s** (60t) | 84 | 12 | 2.30 | 230 px/s | 1 | 17% | 14 px |
| **游侠** (`hero_ranger`) | 复合猎弓，陷阱禁锢与破甲重弩 | 捕兽夹地雷，2.0s定身+40%破甲，全穿贯日 | **3 充能** | **3.5s** (70t) | 85 | 10 | 1.85 | 220 px/s | 1 | 10% | 16 px |
| **法师** (`hero_mage`) | 宝石法杖，光束引导与天基陨石 | 130px领域法阵，持续死光射线，灭世天火 | **1 充能** | **7.0s** (140t)| 70 | 14 | 1.50 | 190 px/s | 0 | 5% | 16 px |

---

## 3. 战士 (Warrior / 剑卫 — `hero_warrior`)

### 3.1 角色定位与战斗弧光
边境重甲骑士遗留的残响。手持沉渊黑钢重盾与单手阔剑，拥有游戏中最厚重的生命承伤与阵线分割能力。通过举盾与弹反吸收敌方核心弹幕，并以金刚巨锤重碾地脉荡平群怪。

### 3.2 基础属性与成长曲线
- **基础属性 (Lv.1)**：
  - 生命值：$120$ | 攻击力：$12$ | 攻击速度：$1.75\text{ 次/秒}$ | 移动速度：$185\text{ px/s}$
  - 射程：$70\text{ px}$ | 护甲：$3$ | 暴击率：$5\%$ | 暴击伤害倍率：$2.0\times$
  - 碰撞体积：$16\text{ px}$
- **成长系数 (Per Level)**：
  - $\Delta\text{HP} = +16$ | $\Delta\text{ATK} = +1.1$ | $\Delta\text{ASPD} = +0.02$ | $\Delta\text{Speed} = +1.0$ | $\Delta\text{Armor} = +0.3$
- **40级极限属性封顶**：
  - 生命值：$744$ | 攻击力：$54.9$ | 攻击速度上限：$2.60\text{ 次/秒}$ | 移速上限：$240\text{ px/s}$ | 基础护甲：$14.7$

### 3.3 核心特色机制：重盾格挡与瞬时招架 (Guard & Parry)
- **架盾指令**：客户端长按右键发送 `guard-command { held: true }`，松开右键发送 `guard-command { held: false }`。
- **架盾状态惩罚与减伤**：
  - 移速衰减：$v_{\text{guard}} = v_{\text{current}} \times 0.50$。
  - 正面承伤减免：减免正面 $180^\circ$ 扇区内受到伤害的 $70\%$（伤害直接乘以 $0.30$ 后结算护甲）。
- **动态弹反判定窗口 (Parry Window)**：
  - 在架盾指令生效的前 $0.35\text{ s}$ (整整 $7\text{ Ticks}$，即 $\text{currentTick} - \text{guardStartTick} \le 7$) 判定为**完美招架状态 (In-Parry Window)**。
  - **招架成功收益**：
    1. **完全免伤**：当前判定命中的攻击伤害强制归零 ($\text{Damage} = 0$)。
    2. **攻击者破势失衡 (Stagger & Break)**：攻击来源若为敌对目标，附加强制硬直锁死状态 $\text{lockedUntil} = \text{tick} + 30$ ($1.5\text{ s}$ 无法移动施法)，且护甲临时削减 $50\%$，持续 $3.0\text{ s}$。
    3. **反震激波 (Retaliation Shockwave)**：战士以自身为中心爆发金色盾芒，对周围 $120\text{ px}$ 圆形区域内所有敌方目标造成：
       $$\text{Damage}_{\text{parry}} = \text{roundHalfUp}(1.80 \times \text{ATK})$$
       并伴随 $140\text{ px}$ 强力击退效果。
    4. 广播战斗事件：`event-combat { kind: "vfx_burst", skillId: "vfx_crown_parry" }` 与音效 `sfx_crit`。

### 3.4 技能全系配置

#### 1. 基础攻击：弧形挥斩 (`skl_hero_warrior_auto`)
- **施法机制**：近战朝向挥砍，CD：$0.0\text{ s}$，前摇：$0.15\text{ s}$ (3 Ticks)。
- **攻击范围**：扇形，半径 $75\text{ px}$，夹角 $105^\circ$。
- **伤害公式**：
  - 主目标伤害系数：$\text{Coef}_{\text{primary}} = 1.15$
  - 扇区其余目标伤害系数：$\text{Coef}_{\text{secondary}} = 0.50$
  $$\text{RawDmg} = \text{ATK} \times (\text{isPrimary} ? 1.15 : 0.50) \times (\text{crit} ? 2.0 : 1.0)$$

#### 2. 一技能：前冲盾击 (`skl_hero_warrior_shield_bash`)
- **技能分类**：基础控制/突进技能，CD：$4.5\text{ s}$ (90 Ticks)，前摇：$0.12\text{ s}$。
- **作用范围**：矩形突刺冲击波，长 $140\text{ px}$，宽 $50\text{ px}$。
- **数值与效果**：
  - 突进推移距离：$60\text{ px}$。
  - 技能伤害系数：$\text{Coef} = 2.20$。
  - 控制效果：附加眩晕 `stun`，持续 $1.2\text{ s}$ (24 Ticks)；附加击退 `knockback`，推离 $160\text{ px}$。
  $$\text{Damage} = \text{computeDamage}(\text{ATK}, 2.20, \text{crit}, \text{TargetArmor})$$

#### 3. 二技能：战意重踏 (`skl_hero_warrior_war_stomp`)
- **技能分类**：阵地控场，CD：$8.0\text{ s}$ (160 Ticks)，前摇：$0.20\text{ s}$。
- **作用范围**：以自身为圆心半径 $140\text{ px}$。
- **数值与效果**：
  - 践踏震碎地面，造成 $\text{Coef} = 1.70$ 的物理冲击。
  - 命中敌人群体减速 $50\%$，持续 $3.0\text{ s}$。
  - 自身获得一层护盾：$\text{ShieldValue} = \text{roundHalfUp}(2.5 \times \text{ATK} + 0.10 \times \text{MaxHP})$，持续 $4.0\text{ s}$。

#### 4. 位移技能：蛮牛冲锋 (`skl_hero_warrior_dash`)
- **充能参数**：**最大 2 层充能**，单层充能耗时 **$4.5\text{ s}$** (90 Ticks)，瞬发（前摇 0.0s），连发内置 GCD：$0.25\text{ s}$。
- **位移属性**：直线突进距离 $160\text{ px}$，位移速度 $800\text{ px/s}$，附带前 $0.20\text{ s}$ (4 Ticks) 无敌帧。
- **穿透伤害**：对冲锋路径上 $40\text{ px}$ 宽度内的敌人造成轻微碰撞伤害：
  $$\text{Damage} = \text{roundHalfUp}(0.80 \times \text{ATK})$$

#### 5. 终极奥义：金刚巨锤·地脉震荡波 (`skl_ult_warrior_golden_hammer`)
- **技能分类**：全屏毁伤大招，CD：**$18.0\text{ s}$** (360 Ticks)，前摇：$0.25\text{ s}$。
- **技能机制**：战士跃起凝聚耀金神圣巨锤轰击地面，形成双重毁灭波：
  1. **原点轰击 (Ground Zero Impact)**：以落点为中心半径 $160\text{ px}$ 区域，受到巨锤垂直重砸：
     $$\text{Damage}_{\text{smash}} = \text{computeDamage}(\text{ATK}, 4.20, \text{crit}, \text{TargetArmor})$$
     附加强制强压倒地与眩晕 $2.0\text{ s}$ (40 Ticks)。
  2. **地脉震荡环波 (Seismic Shockwave Cascades)**：巨锤击碎地脉，形成 3 道由内向外依次扩散的环形冲击波（半径从 $160\text{ px} \to 240\text{ px} \to 360\text{ px}$，每波间隔 $0.15\text{ s}$）：
     - 每道波纹对扫过的目标造成：
       $$\text{Damage}_{\text{wave}} = \text{computeDamage}(\text{ATK}, 1.20, \text{crit}, \text{TargetArmor})$$
     - 重叠总伤害理论上限（内圈全中）：$4.20 + 3 \times 1.20 = \mathbf{7.80 \times \text{ATK}}$。
     - 留下一片崩裂金痕减速区（持续 $4.0\text{ s}$，进入敌人移速降低 $40\%$）。

---

## 4. 刺客 (Assassin / 残月刺客 — `hero_assassin`)

### 4.1 角色定位与战斗弧光
潜行在裂谷暗影中的无情处刑者。手持淬毒双刃，拥有全职业最高的爆发移动速度与单体斩杀倍率。善于在敌阵盲区遁入虚无，伺机贴近精英首领爆发出必杀一击。

### 4.2 基础属性与成长曲线
- **基础属性 (Lv.1)**：
  - 生命值：$84$ | 攻击力：$12$ | 攻击速度：$2.30\text{ 次/秒}$ | 移动速度：$230\text{ px/s}$
  - 射程：$72\text{ px}$ | 护甲：$1$ | 暴击率：$17\%$ | 暴击伤害倍率：$2.2\times$
  - 碰撞体积：$14\text{ px}$
- **成长系数 (Per Level)**：
  - $\Delta\text{HP} = +10$ | $\Delta\text{ATK} = +1.1$ | $\Delta\text{ASPD} = +0.03$ | $\Delta\text{Speed} = +1.0$ | $\Delta\text{Armor} = +0.2$ | $\Delta\text{Crit} = +0.1\%$
- **40级极限属性封顶**：
  - 生命值：$474$ | 攻击力：$54.9$ | 攻击速度上限：$3.20\text{ 次/秒}$ | 移速上限：$295\text{ px/s}$ | 基础暴击率：$20.9\%$

### 4.3 核心特色机制：暗影潜行与3倍伏击暴击 (Stealth & 3x Ambush)
- **潜行激活与状态特性 (`skl_hero_assassin_stealth`)**：
  - 刺客进入遁影状态，最长维持 $T_{\text{stealth}} = 5.0\text{ s}$ (100 Ticks)。
  - **仇恨清除**：敌方 AI 索敌列表立即抹去该刺客 ID (`targetId = null`)，所有追踪弹道失去焦点。
  - **机动增益**：移速获得爆发提升 $+30\%$ ($v_{\text{stealth}} = v \times 1.30$)，且具有穿透怪物碰撞体积特性 (`ignoreEntityCollision = true`)。
- **3倍伏击暴击伤害机制 (Ambush Multiplier Formula)**：
  - 在潜行状态下发动的下一次基础普攻或主动技能，必定触发暴击，并施加特殊的 **$3.0\times$ 伏击核心乘区**。
  - 若攻击发生在目标背向视角（目标与刺客夹角 $\Delta\theta > 120^\circ$，即**背刺判定**），额外无视目标 $50\%$ 的基础护甲。
  - **伏击斩杀数学公式**：
    $$\text{Armor}_{\text{eff}} = \text{isBackstab} ? (\text{TargetArmor} \times 0.50) : \text{TargetArmor}$$
    $$\text{Damage}_{\text{raw}} = \text{ATK} \times \text{SkillCoef} \times 3.0 \times \text{CritMult}_{\text{assassin}}$$
    $$\text{Damage}_{\text{ambush}} = \text{roundHalfUp}\left(\text{Damage}_{\text{raw}} \times \frac{60}{60 + \text{Armor}_{\text{eff}}}\right)$$
  - 示例计算（Lv.1 刺客，ATK=12，普攻第一段系数 0.70，暴击倍率 2.2）：
    $$\text{Damage}_{\text{raw}} = 12 \times 0.70 \times 3.0 \times 2.2 = 55.44 \implies \text{对 3 点护甲单体造成 } 53 \text{ 点瞬间真实斩杀伤害！}$$
- **破隐规则**：命中任何敌方目标、释放非位移伤害技能、受到超过最大生命值 $15\%$ 的范围爆炸伤害时，潜行立即解除。

### 4.4 技能全系配置

#### 1. 基础攻击：双生毒刃 (`skl_hero_assassin_auto`)
- **施法机制**：超高频交替双刺，CD：$0.0\text{ s}$，单次挥刃前摇：$0.08\text{ s}$。
- **攻击范围**：小夹角扇区，半径 $72\text{ px}$，夹角 $75^\circ$。
- **双段攻击结算**：
  - 第一刀（左匕）：$\text{Coef}_1 = 0.70$，附加 $15\%$ 减速持续 $1.0\text{ s}$。
  - 第二刀（右匕）：$\text{Coef}_2 = 0.90$，若目标处于流血状态，暴击率提升 $+25\%$。
  $$\text{RawDmg}_{\text{total}} = \text{ATK} \times (0.70 + 0.90) \times (\text{crit} ? 2.2 : 1.0)$$

#### 2. 一技能：暗影遁形 (`skl_hero_assassin_stealth`)
- **技能分类**：核心隐身强化，CD：**$11.0\text{ s}$** (220 Ticks)，前摇：$0.05\text{ s}$。
- **效果**：进入潜行持续 $5.0\text{ s}$，移速 $+30\%$，下一击赋予 $3.0\times$ 必暴伏击倍率。如果在击杀精英怪后 $2.0\text{ s}$ 内施法，该技能冷却时间返还 $50\%$。

#### 3. 二技能：瞬狱影袭 (`skl_hero_assassin_shadow_step`)
- **技能分类**：指向性空间折跃，CD：**$6.0\text{ s}$** (120 Ticks)，瞬发。
- **作用距离**：最大瞄准距离 $280\text{ px}$。
- **折跃机制**：瞬间闪现至光标位置（若选定目标则闪现至目标背后 $30\text{ px}$ 处），对目标及周围 $80\text{ px}$ 敌人群体进行十字切裂：
  $$\text{Damage} = \text{computeDamage}(\text{ATK}, 1.85, \text{crit}, \text{TargetArmor})$$
  并附加剧毒流血：每秒受到 $0.40 \times \text{ATK}$ 真实伤害（无视护甲），持续 $3.0\text{ s}$。

#### 4. 位移技能：幽影滑步 (`skl_hero_assassin_dash`)
- **充能参数**：**最大 3 层充能**，单层充能耗时 **$3.0\text{ s}$** (60 Ticks)，瞬发，连发 GCD：$0.20\text{ s}$。
- **位移属性**：向指定摇杆/按键方向迅捷冲刺 $180\text{ px}$，位移时长 $0.12\text{ s}$，带 $0.18\text{ s}$ 无敌帧。
- **残影假身**：在起点留下一具维持 $0.8\text{ s}$ 的烟雾残影，可误导周围小怪弹道。

#### 5. 终极奥义：残月·千刃无间斩 (`skl_ult_assassin_eclipse`)
- **技能分类**：超高爆发无敌斩，CD：**$15.0\text{ s}$** (300 Ticks)，前摇：$0.10\text{ s}$。
- **作用机制**：刺客化身残月黑芒融入虚空，在 $185\text{ px}$ 范围内连续进行 6 次无目标可锁定的超高速瞬杀折跃，随后以终结十字击砸向生命值最低的敌人：
  1. **6连飞刃连击**：每次随机穿梭打击一个有效敌人，每次伤害系数 $\text{Coef} = 0.95$。
  2. **终极处决斩 (Final Execution Hit)**：
     $$\text{Coef}_{\text{finish}} = 3.60 + 2.0 \times \left(1 - \frac{\text{TargetHP}}{\text{TargetMaxHP}}\right)$$
     对低血量首领最高达成 $\mathbf{5.60 \times \text{ATK}}$ 的极限斩杀！斩杀期间自身处于完全无敌状态。

---

## 5. 游侠 (Ranger / 游猎 — `hero_ranger`)

### 5.1 角色定位与战斗弧光
旧林废墟中巡行千里的神射手。手挽巨弦复合猎弓，精通战场空间布设、陷阱索敌与超远距离贯穿打击。以精密弹道和战术陷阱撕裂敌人防线，是队伍中最稳健的持续输出与弱点暴露核心。

### 5.2 基础属性与成长曲线
- **基础属性 (Lv.1)**：
  - 生命值：$85$ | 攻击力：$10$ | 攻击速度：$1.85\text{ 次/秒}$ | 移动速度：$220\text{ px/s}$
  - 射程：$380\text{ px}$ | 护甲：$1$ | 暴击率：$10\%$ | 暴击伤害倍率：$2.0\times$
  - 碰撞体积：$16\text{ px}$
- **成长系数 (Per Level)**：
  - $\Delta\text{HP} = +11$ | $\Delta\text{ATK} = +0.9$ | $\Delta\text{ASPD} = +0.03$ | $\Delta\text{Speed} = +1.2$ | $\Delta\text{Armor} = +0.2$ | $\Delta\text{Crit} = +0.1\%$
- **40级极限属性封顶**：
  - 生命值：$514$ | 攻击力：$45.1$ | 攻击速度上限：$2.20\text{ 次/秒}$ | 移速上限：$280\text{ px/s}$ | 基础暴击率：$13.9\%$

### 5.3 核心特色机制一：战术捕兽夹与高爆陷阱 (Snare & Explosive Traps)
- **布置逻辑 (`skl_hero_ranger_snare_trap`)**：
  - 游侠在指定坐标放置一枚隐蔽捕兽夹陷阱。
  - 布设延迟（激活倒计时）：$t_{\text{arm}} = 0.40\text{ s}$。
  - 存在上限：场上最多并存 **3 具陷阱**；存活周期 $30.0\text{ s}$。
  - 触发判定：任意敌对怪物进入触发圆心半径 $R_{\text{trigger}} = 45\text{ px}$ 范围即刻起爆。
- **复合打击与破甲公式 (Immobilize & Defense Shred)**：
  1. **强制定身 (Snare / Immobilize)**：踩中陷阱的主目标被精钢荆棘死死咬住，$2.0\text{ s}$ 内移速强制归零 ($v = 0$)，无法进行突进位移。
  2. **绝对破甲印记 (Defense Shred Debuff)**：
     - 主目标及其周围 $95\text{ px}$ 内所有波及敌人，物理与元素护甲被割裂削减 **$40\%$**，持续 $4.0\text{ s}$ (80 Ticks)：
       $$\text{Armor}_{\text{debuffed}} = \text{TargetArmor} \times (1 - 0.40) = 0.60 \times \text{TargetArmor}$$
     - 这一破甲效果与所有队友（战士、刺客、法师）共享！极大放大了团队击杀效率。
  3. **高爆破片破伤 (Explosive Detonation)**：
     - 触发后延时 $0.20\text{ s}$ 诱发底座炸药爆轰，对 $95\text{ px}$ 半径圆形区域造成高额破片伤害：
       $$\text{Damage}_{\text{trap}} = \text{computeDamage}(\text{ATK}, 2.40, \text{crit}, \text{Armor}_{\text{debuffed}})$$

### 5.4 核心特色机制二：蓄力破甲床弩贯穿矢 (Charged Sniper Ballista Bolt)
- **操作交互**：客户端支持长按技能按键/鼠标右键聚能蓄力，松开即可射出贯日重箭。
- **蓄力阶段数学模型**：
  - 蓄力时长：$t_{\text{charge}} \in [0.0\text{ s}, 1.5\text{ s}]$（最高 $30\text{ Ticks}$ 达满蓄力）。
  - **蓄力伤害倍率增长**：
    $$\text{ScaleFactor}(t) = 1.80 + \frac{t}{1.5} \times (4.50 - 1.80) = 1.80 + 1.80 \times t \quad (t \in [0, 1.5])$$
    - 快速瞬发 ($t=0.0\text{ s}$)：基础倍率 $1.80 \times \text{ATK}$。
    - 满额蓄力 ($t=1.5\text{ s}$)：峰值基础倍率达到惊人的 $\mathbf{4.50 \times \text{ATK}}$！
- **全线穿透与距离衰减增益 (Infinite Line Pierce & Range Bonus)**：
  - 弹道速度：$1200\text{ px/s}$，全弹道长度达到 $900\text{ px}$，弹道有效判定线宽 $32\text{ px}$。
  - **无限穿透**：无视穿透数量上限，穿透沿途遇到的所有小怪、精英及首领实体。
  - **狙击距离奖励 (Sniper Distance Multiplier)**：
    距离越远，重力势能转化为的撞击动能越强，每飞行 $100\text{ px}$，伤害递增 $+5\%$（最高在 $900\text{ px}$ 处获得 $+45\%$ 增伤）：
    $$\text{DistanceMul}(D) = 1.0 + \min\left(0.45, \frac{D}{100} \times 0.05\right)$$
  - **满蓄力极远距离单发极限理论公式**：
    $$\text{Damage}_{\text{sniper}} = \text{ATK} \times 4.50 \times 1.45 \times (\text{crit} ? 2.0 : 1.0) = \mathbf{13.05 \times \text{ATK} \text{ (暴击爆头顶伤)}}$$

### 5.5 技能全系配置

#### 1. 基础攻击：破风猎矢 (`skl_hero_ranger_auto`)
- **施法机制**：超远射程单发直射，CD：$0.0\text{ s}$，前摇：$0.10\text{ s}$。
- **弹道属性**：射程 $400\text{ px}$，弹道飞行速度 $800\text{ px/s}$，自带 1 次贯穿 (`pierce = 1`)。
- **伤害公式**：
  $$\text{Damage} = \text{computeDamage}(\text{ATK}, 1.10, \text{crit}, \text{TargetArmor})$$

#### 2. 一技能：钢齿爆破陷阱 (`skl_hero_ranger_snare_trap`)
- **技能分类**：阵地定身破甲地雷，CD：**$8.0\text{ s}$** (160 Ticks)，前摇：$0.20\text{ s}$。
- **机制**：指定地点布设陷阱（射程 $250\text{ px}$），主目标定身 $2.0\text{ s}$，范围割裂护甲 $40\%$ (持续 $4.0\text{ s}$)，起爆造成 $2.40 \times \text{ATK}$ 范围物理/火焰伤害。

#### 3. 二技能：战术箭雨 (`skl_hero_ranger_rain_of_arrows`)
- **技能分类**：大范围持续压制，CD：**$7.0\text{ s}$** (140 Ticks)，前摇：$0.18\text{ s}$。
- **作用范围**：指定 $140\text{ px}$ 半径圆形区域，射程 $350\text{ px}$。
- **数值与效果**：
  - 引导持续 $1.5\text{ s}$，天降密集群箭（共 15 波箭雨），对区域内目标总计造成 $2.70 \times \text{ATK}$ 伤害。
  - 处于箭雨区域内的所有敌人受到 $45\%$ 迟缓减速。

#### 4. 位移技能：腾跃翻滚 (`skl_hero_ranger_dash`)
- **充能参数**：**最大 3 层充能**，单层充能耗时 **$3.5\text{ s}$** (70 Ticks)，瞬发，连发 GCD：$0.25\text{ s}$。
- **位移属性**：向摇杆方向敏捷翻滚 $190\text{ px}$，位移时长 $0.15\text{ s}$，提供 $0.25\text{ s}$ 无敌判定。
- **后撤步被动**：翻滚后 $3.0\text{ s}$ 内射出的第一箭必定暴击，且攻速额外提升 $+30\%$。

#### 5. 终极奥义：猎神重弩·贯日破军矢 (`skl_ult_ranger_ballista_bolt`)
- **技能分类**：全屏穿透巨弹，CD：**$15.0\text{ s}$** (300 Ticks)，支持蓄力 $0 \sim 1.5\text{ s}$。
- **弹道规格**：长度 $900\text{ px}$，线宽 $32\text{ px}$，飞行速度 $1200\text{ px/s}$。
- **伤害公式**：
  $$\text{Damage} = \text{computeDamage}(\text{ATK}, \text{ScaleFactor}(t) \times \text{DistanceMul}(D), \text{crit}, \text{TargetArmor})$$
  附带强击碎退机制，被命中者强制击退 $80\text{ px}$ 并打断其技能读条。

---

## 6. 法师 (Mage / 符法师 — `hero_mage`)

### 6.1 角色定位与战斗弧光
通晓沉渊禁忌符文与天体秘术的学者。身披幽蓝法袍，手持镶嵌深渊核晶的宝石法杖。身躯最为孱弱，但掌控全屏毁灭级别的符文法阵、持续高频溶解射线的引导死光，以及撕裂苍穹的末日陨石。

### 6.2 基础属性与成长曲线
- **基础属性 (Lv.1)**：
  - 生命值：$70$ | 攻击力：$14$ | 攻击速度：$1.50\text{ 次/秒}$ | 移动速度：$190\text{ px/s}$
  - 射程：$320\text{ px}$ | 护甲：$0$ | 暴击率：$5\%$ | 暴击伤害倍率：$2.0\times$
  - 碰撞体积：$16\text{ px}$
- **成长系数 (Per Level)**：
  - $\Delta\text{HP} = +9$ | $\Delta\text{ATK} = +1.4$ | $\Delta\text{ASPD} = +0.02$ | $\Delta\text{Speed} = +1.0$ | $\Delta\text{Armor} = +0.15$
- **40级极限属性封顶**：
  - 生命值：$421$ | 攻击力：$68.6$ | 攻击速度上限：$1.60\text{ 次/秒}$ | 移速上限：$240\text{ px/s}$ | 基础护甲：$5.85$

### 6.3 核心特色机制一：持续聚焦·死亡射线 (Channeled Death-Ray Laser)
- **引导控制流 (`skl_hero_mage_death_ray`)**：
  - 法师向指定朝向射出一道持续性奥术等离子激光束。
  - 引导时长：最长可持续引导 $T_{\text{channel}} = 3.0\text{ s}$ (整整 $60\text{ Ticks}$)。
  - 引导期间法师移速降低 $60\%$ ($v_{\text{channel}} = 0.40 \times v$)，光束朝向可按最大 $120^\circ/\text{s}$ 的角速度平滑转向。
- **射线空间几何碰撞**：
  - 光束长度 $L_{\text{beam}} = 440\text{ px}$，线宽 $W_{\text{beam}} = 36\text{ px}$。
  - 点到线段碰撞检测算法：若怪物坐标 $(E_x, E_y)$ 到法师枪口朝向线段的垂线距离 $\le (18 + \text{radius})$，判定为击中。
- **高频 Tick 判定与聚焦递增公式**：
  - 伤害频率：每隔 $0.20\text{ s}$ (4 Ticks) 触发一次判定，完整引导包含 **15 次高频伤害 Tick**。
  - **聚焦熔毁机制 (Focus Meltdown)**：激光对同一目标持续照射时，伤害逐秒升温。
    - 照射 $0.0 \sim 1.0\text{ s}$：单 Tick 系数 $\text{Coef} = 0.35$。
    - 照射 $1.0 \sim 2.0\text{ s}$：单 Tick 系数递增 $+20\% \implies \text{Coef} = 0.42$。
    - 照射 $2.0 \sim 3.0\text{ s}$：单 Tick 系数达到峰值 $+40\% \implies \text{Coef} = 0.49$。
  - 单体全中理论总系数：
    $$\text{Coef}_{\text{total}} = 5 \times 0.35 + 5 \times 0.42 + 5 \times 0.49 = 1.75 + 2.10 + 2.45 = \mathbf{6.30 \times \text{ATK}!}$$
    高频持续打击可极速融化高血量重装 Boss！

### 6.4 核心特色机制二：秘法阵列与召唤符阵 (Arcane Rune Circle / 法阵)
- **法阵部署机制 (`skl_hero_mage_rune_array`)**：
  - 施法距离 $360\text{ px}$，在指定地面召唤一座发光的远古奥术结界（半径 $R_{\text{array}} = 130\text{ px}$），存续时长 $6.0\text{ s}$。
- **多重阵列增益与惩戒效果**：
  1. **重力牵引与迟滞**：进入法阵的全部敌人移速降低 $45\%$，且向阵心微幅牵引。
  2. **符文共振脉冲**：法阵每隔 $1.0\text{ s}$ 发生一次地脉充能爆发（共 6 次脉冲），每次脉冲对全阵敌人造成：
     $$\text{Damage}_{\text{pulse}} = \text{computeDamage}(\text{ATK}, 0.85, \text{crit}, \text{TargetArmor})$$
     累计法阵伤害总系数达 $5.10 \times \text{ATK}$。
  3. **友军超频领域 (Allied Resonance Buff)**：友军（包括自身）站在法阵中时，获得 $+15\%$ 额外技能急速 (CDR)，且所有技能造成的魔法伤害提升 $+20\%$。

### 6.5 核心特色机制三：天启灭世陨石 (Apocalyptic Meteor)
- **大招机制 (`skl_ult_mage_apocalyptic_meteor`)**：
  - CD：**$20.0\text{ s}$** (400 Ticks)，施法前摇预警：$1.20\text{ s}$ (24 Ticks)。
- **天基撞击范围与毁伤**：
  - 地面出现巨大的炽红符文警示圈（半径 $R_{\text{meteor}} = 180\text{ px}$）。
  - **核心撞击伤害 (Impact Cataclysm)**：
    天外巨石垂直砸落，瞬间对 $180\text{ px}$ 范围内所有敌方单位造成毁灭性轰杀：
    $$\text{Damage}_{\text{impact}} = \text{computeDamage}(\text{ATK}, 5.80, \text{crit}, \text{TargetArmor})$$
    并使全场被命中怪物强力击倒眩晕 $1.5\text{ s}$ (30 Ticks)。
  - **岩浆余烬火海 (Molten Crater Residual)**：
    撞击中心留下一片剧烈燃烧的熔岩火海，持续燃烧 $4.5\text{ s}$。每隔 $0.5\text{ s}$ 触发一次烈焰灼烧（共 9 次灼烧），每次造成：
    $$\text{Damage}_{\text{burn}} = \text{computeDamage}(\text{ATK}, 0.60, false, 0) \quad (\text{火海无视护甲})$$
    火海封路满额理论伤害可达 $5.40 \times \text{ATK}$，整套终结技总倍率超越 $\mathbf{11.20 \times \text{ATK}}$！

### 6.6 技能全系配置

#### 1. 基础攻击：炽燃奥术火球 (`skl_hero_mage_auto`)
- **施法机制**：单手挥杖发射迸发奥术微粒的飞弹，CD：$0.0\text{ s}$，前摇：$0.15\text{ s}$。
- **弹道属性**：射程 $320\text{ px}$，飞行速度 $620\text{ px/s}$，命中产生 $45\text{ px}$ 微型溅射。
- **伤害公式**：
  - 直接命中：$\text{Coef} = 1.05$。
  - 点燃效果：附加“奥术灼烧”，每秒造成 $0.25 \times \text{ATK}$ 持续伤害，持续 $3.0\text{ s}$（可叠加 3 层）。

#### 2. 一技能：灭杀死光射线 (`skl_hero_mage_death_ray`)
- **技能分类**：持续引导型光束，CD：**$9.0\text{ s}$** (180 Ticks，引导结束起算)。
- **机制**：引导最多 $3.0\text{ s}$，长 $440\text{ px}$，宽 $36\text{ px}$，每 $0.2\text{ s}$ 造成一次 $0.35 \sim 0.49 \times \text{ATK}$ 融化伤害，全中总伤害 $6.30 \times \text{ATK}$。

#### 3. 二技能：远古召唤符阵 (`skl_hero_mage_rune_array`)
- **技能分类**：大范围领域结界，CD：**$12.0\text{ s}$** (240 Ticks)，前摇：$0.25\text{ s}$。
- **机制**：半径 $130\text{ px}$ 持续 $6.0\text{ s}$，敌军减速 $45\%$，每秒爆发 $0.85 \times \text{ATK}$ 脉冲，友军在阵内伤害增幅 $+20\%$、CDR $+15\%$。

#### 4. 位移技能：虚空跃迁 (`skl_hero_mage_dash`)
- **充能参数**：**仅 1 层充能**（严格受限，考验施法走位），充能时间 **$7.0\text{ s}$** (140 Ticks)，瞬发。
- **位移属性**：瞬间在空间中折叠闪烁 $220\text{ px}$，提供 $0.30\text{ s}$ 极长无敌护盾。
- **奥术虚影**：在原点留下一枚奥术核晶引爆，将周围贴身近战敌人击退 $120\text{ px}$。

#### 5. 终极奥义：天启灭世陨石 (`skl_ult_mage_apocalyptic_meteor`)
- **技能分类**：毁灭级空袭召唤，CD：**$20.0\text{ s}$** (400 Ticks)，落点预警：$1.2\text{ s}$。
- **数值**：落点半径 $180\text{ px}$，直击 $5.80 \times \text{ATK}$ + 眩晕 $1.5\text{ s}$，留下 $4.5\text{ s}$ 熔岩坑道（共 9 次灼烧，每次 $0.60 \times \text{ATK}$ 真实伤害）。

---

## 7. 技能配置清单与 JSON 规范 (Schema Mirror)

所有技能严格遵守项目 `config/skills.json` 配置架构与命名约束：
- 基础技能 ID 规范：`skl_<ownerId>_<action>`
- 终极技能 ID 规范：`skl_ult_<ownerId>_<action>`
- 冷却时间规范：`cooldownSec` 与服务端 $20\text{ Hz}$ 帧率精准对齐。

```json
{
  "skills_four_core_classes": [
    {
      "id": "skl_hero_warrior_auto",
      "ownerId": "hero_warrior",
      "category": "hero-base",
      "name_zh": "弧形挥斩",
      "cooldownSec": 0.0,
      "windupSec": 0.15,
      "targeting": "direction",
      "range": { "shape": "sector", "radius": 75, "angleDeg": 105 },
      "damage": { "primaryCoef": 1.15, "secondaryCoef": 0.50 }
    },
    {
      "id": "skl_hero_warrior_shield_bash",
      "ownerId": "hero_warrior",
      "category": "hero-base",
      "name_zh": "前冲盾击",
      "cooldownSec": 4.5,
      "windupSec": 0.12,
      "targeting": "direction",
      "range": { "shape": "line", "length": 140, "width": 50 },
      "damage": { "coef": 2.20 },
      "effects": [
        { "type": "stun", "durationSec": 1.2 },
        { "type": "knockback", "value": 160 }
      ]
    },
    {
      "id": "skl_hero_warrior_dash",
      "ownerId": "hero_warrior",
      "category": "hero-base",
      "name_zh": "蛮牛冲锋",
      "cooldownSec": 4.5,
      "charges": 2,
      "gcdSec": 0.25,
      "targeting": "direction",
      "range": { "shape": "line", "length": 160, "width": 40 },
      "damage": { "coef": 0.80 },
      "projectile": { "type": "dash" },
      "effects": [{ "type": "invulnerable", "durationSec": 0.20 }]
    },
    {
      "id": "skl_ult_warrior_golden_hammer",
      "ownerId": "hero_warrior",
      "category": "hero-ult",
      "name_zh": "金刚巨锤·地脉震荡波",
      "cooldownSec": 18.0,
      "windupSec": 0.25,
      "targeting": "point",
      "range": { "shape": "circle", "radius": 160, "waveRadiusMax": 360 },
      "damage": { "coef": 4.20, "waveCoef": 1.20, "waveCount": 3 },
      "effects": [
        { "type": "stun", "durationSec": 2.0 },
        { "type": "slowZone", "value": 0.40, "durationSec": 4.0 }
      ]
    },
    {
      "id": "skl_hero_assassin_auto",
      "ownerId": "hero_assassin",
      "category": "hero-base",
      "name_zh": "双生毒刃",
      "cooldownSec": 0.0,
      "windupSec": 0.08,
      "targeting": "direction",
      "range": { "shape": "sector", "radius": 72, "angleDeg": 75 },
      "damage": { "comboCoefs": [0.70, 0.90] }
    },
    {
      "id": "skl_hero_assassin_stealth",
      "ownerId": "hero_assassin",
      "category": "hero-base",
      "name_zh": "暗影遁形",
      "cooldownSec": 11.0,
      "targeting": "self",
      "effects": [
        { "type": "stealth", "durationSec": 5.0, "speedBonus": 0.30 },
        { "type": "ambushBonus", "critMultiplier": 3.0, "ignoreArmorBackstab": 0.50 }
      ]
    },
    {
      "id": "skl_hero_assassin_shadow_step",
      "ownerId": "hero_assassin",
      "category": "hero-base",
      "name_zh": "瞬狱影袭",
      "cooldownSec": 6.0,
      "targeting": "point",
      "range": { "radius": 280, "impactRadius": 80 },
      "damage": { "coef": 1.85, "bleedCoefPerSec": 0.40, "bleedDuration": 3.0 }
    },
    {
      "id": "skl_hero_assassin_dash",
      "ownerId": "hero_assassin",
      "category": "hero-base",
      "name_zh": "幽影滑步",
      "cooldownSec": 3.0,
      "charges": 3,
      "gcdSec": 0.20,
      "targeting": "direction",
      "range": { "shape": "line", "length": 180 },
      "projectile": { "type": "dash" },
      "effects": [{ "type": "invulnerable", "durationSec": 0.18 }]
    },
    {
      "id": "skl_ult_assassin_eclipse",
      "ownerId": "hero_assassin",
      "category": "hero-ult",
      "name_zh": "残月·千刃无间斩",
      "cooldownSec": 15.0,
      "windupSec": 0.10,
      "targeting": "self",
      "range": { "radius": 185 },
      "damage": { "slashCount": 6, "slashCoef": 0.95, "finishBaseCoef": 3.60, "finishExecuteBonusMax": 2.0 }
    },
    {
      "id": "skl_hero_ranger_auto",
      "ownerId": "hero_ranger",
      "category": "hero-base",
      "name_zh": "破风猎矢",
      "cooldownSec": 0.0,
      "windupSec": 0.10,
      "targeting": "direction",
      "range": { "shape": "line", "length": 400 },
      "damage": { "coef": 1.10 },
      "projectile": { "type": "arrow", "speedPxPerSec": 800, "pierce": 1, "hitRadius": 8 }
    },
    {
      "id": "skl_hero_ranger_snare_trap",
      "ownerId": "hero_ranger",
      "category": "hero-base",
      "name_zh": "钢齿爆破陷阱",
      "cooldownSec": 8.0,
      "targeting": "point",
      "range": { "triggerRadius": 45, "blastRadius": 95 },
      "damage": { "coef": 2.40 },
      "placement": { "maxActive": 3, "lifeSec": 30.0, "armSec": 0.40 },
      "effects": [
        { "type": "immobilize", "durationSec": 2.0 },
        { "type": "defenseShred", "value": 0.40, "durationSec": 4.0 }
      ]
    },
    {
      "id": "skl_hero_ranger_dash",
      "ownerId": "hero_ranger",
      "category": "hero-base",
      "name_zh": "腾跃翻滚",
      "cooldownSec": 3.5,
      "charges": 3,
      "gcdSec": 0.25,
      "targeting": "direction",
      "range": { "shape": "line", "length": 190 },
      "projectile": { "type": "dash" },
      "effects": [{ "type": "invulnerable", "durationSec": 0.25 }]
    },
    {
      "id": "skl_ult_ranger_ballista_bolt",
      "ownerId": "hero_ranger",
      "category": "hero-ult",
      "name_zh": "猎神重弩·贯日破军矢",
      "cooldownSec": 15.0,
      "chargeTimeMaxSec": 1.5,
      "targeting": "direction",
      "range": { "shape": "line", "length": 900, "width": 32 },
      "damage": { "minCoef": 1.80, "maxCoef": 4.50, "rangeBonusPer100px": 0.05, "maxRangeBonus": 0.45 },
      "projectile": { "type": "ballista", "speedPxPerSec": 1200, "pierce": 9999 }
    },
    {
      "id": "skl_hero_mage_auto",
      "ownerId": "hero_mage",
      "category": "hero-base",
      "name_zh": "炽燃奥术火球",
      "cooldownSec": 0.0,
      "windupSec": 0.15,
      "targeting": "direction",
      "range": { "shape": "line", "length": 320, "splashRadius": 45 },
      "damage": { "coef": 1.05, "burnDotCoef": 0.25, "burnDuration": 3.0 },
      "projectile": { "type": "orb", "speedPxPerSec": 620, "pierce": 0 }
    },
    {
      "id": "skl_hero_mage_death_ray",
      "ownerId": "hero_mage",
      "category": "hero-base",
      "name_zh": "灭杀死光射线",
      "cooldownSec": 9.0,
      "channelDurationSec": 3.0,
      "tickIntervalSec": 0.20,
      "targeting": "direction",
      "range": { "shape": "line", "length": 440, "width": 36 },
      "damage": { "baseTickCoef": 0.35, "rampUpPerSec": 0.20, "maxRampMultiplier": 1.40 }
    },
    {
      "id": "skl_hero_mage_rune_array",
      "ownerId": "hero_mage",
      "category": "hero-base",
      "name_zh": "远古召唤符阵",
      "cooldownSec": 12.0,
      "durationSec": 6.0,
      "targeting": "point",
      "range": { "shape": "circle", "radius": 130 },
      "damage": { "pulseIntervalSec": 1.0, "pulseCoef": 0.85 },
      "effects": [
        { "type": "slowZone", "value": 0.45 },
        { "type": "alliedBuff", "cdrAdd": 0.15, "magicDamageMul": 1.20 }
      ]
    },
    {
      "id": "skl_hero_mage_dash",
      "ownerId": "hero_mage",
      "category": "hero-base",
      "name_zh": "虚空跃迁",
      "cooldownSec": 7.0,
      "charges": 1,
      "targeting": "direction",
      "range": { "shape": "teleport", "length": 220 },
      "effects": [{ "type": "invulnerable", "durationSec": 0.30 }]
    },
    {
      "id": "skl_ult_mage_apocalyptic_meteor",
      "ownerId": "hero_mage",
      "category": "hero-ult",
      "name_zh": "天启灭世陨石",
      "cooldownSec": 20.0,
      "windupSec": 1.20,
      "targeting": "point",
      "range": { "shape": "circle", "radius": 180 },
      "damage": { "impactCoef": 5.80, "craterBurnCoef": 0.60, "craterDuration": 4.5, "burnInterval": 0.5 },
      "effects": [{ "type": "stun", "durationSec": 1.5 }]
    }
  ]
}
```

---

## 8. 网络协议与战斗事件字典

### 8.1 客户端请求消息 (C2S Payloads)
- **释放常规技能与蓄力**:
  ```ts
  C2S.ACTIVATE_SKILL: {
    skillId: string;        // e.g. "skl_ult_ranger_ballista_bolt"
    targetX: number;        // 目标世界坐标 X
    targetY: number;        // 目标世界坐标 Y
    charged?: boolean;      // 是否经过蓄力触发
    chargeRatio?: number;   // 蓄力比例 [0.0, 1.0]
    tick: number;           // 客户端同步发起 Tick
  }
  ```
- **架盾/取消架盾 (战士专用)**:
  ```ts
  C2S.GUARD_COMMAND: {
    held: boolean;          // true 为举盾，false 为松开
  }
  ```

### 8.2 服务端权威战斗事件 (S2C `event-combat` Kind 字典)
- `"guard_raise"`: 战士举盾生效，广播正面格挡姿态渲染。
- `"vfx_crown_parry"`: 完美弹反成功，触发全屏慢放 1 帧、强力金色金属打击特效与反震音效。
- `"stealth_enter"`: 刺客进入潜行，自身半透明，对敌方实体透明化。
- `"stealth_break"`: 刺客破隐，若伴随伏击暴击则广播巨大红金特写伤害数字 `ambush: true`。
- `"trap_placed"`: 游侠布置陷阱，广播地刺/捕兽夹地面 Entity。
- `"trap_triggered"`: 陷阱被踏破，广播定身藤蔓缠绕特效与二次烈焰爆炸。
- `"laser_beam_tick"`: 法师死亡光束持续扫描，广播高能等离子粒子流与目标焦点灼穿火星。
- `"meteor_warning"`: 陨石天顶阴影缩圈预警 ($1.2\text{ s}$倒计时)。
- `"meteor_impact"`: 陨石轰击原点，引发全屏震屏 (Shake $15\text{ px}$) 与地裂熔岩坑。

---
*文档编制完成，符合《沉渊回响》权威架构标准。*
