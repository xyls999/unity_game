# 《沉渊回响》30+ 专属原声音乐程序化生成与听觉架构圣经
# Audio Director's Master Specification: Procedural Musical Identities for 30+ Unique OSTs

> **版本**：v2.0.0 · Master Production Spec  
> **角色**：Audio Director & Procedural Sound Architect (Agent 5)  
> **工程代号**：`echoes_of_the_deep` / `ossuary_audio_system`  
> **资产目标**：五大幕次（5 Acts）专属程序化音乐身份，涵盖 **30 首关卡阶段 BGM（5-6 首/幕）** + **10 首大型多乐章 Boss 史诗原声（2 首/幕，每首 3-4 乐章）**，共计 **40 首 100% 独立非重叠的原创音乐资产**。  
> **生成范式**：纯离线与实时算法程序化合成（Algorithmic Procedural Synthesis），零外部黑盒采样依赖，基于物理建模、FM 频调合成、共振蜂窝滤波、L-System 分形琶音与马尔可夫链状态机编曲。

---

## 目录 (Table of Contents)

1. [音频总监战略愿景与声音哲学 (Audio Direction Vision & Philosophy)](#1-音频总监战略愿景与声音哲学)
2. [五大幕次听觉宇宙架构速览 (5 Acts Sonic Universe Overview)](#2-五大幕次听觉宇宙架构速览)
3. [程序化合成引擎与 DSP 数学模型 (Procedural Synthesis & DSP Architecture)](#3-程序化合成引擎与-dsp-数学模型)
4. [幕次 I：多利亚墓牢与沉渊地城 (Act I: Dorian Dungeon)](#4-幕次-i多利亚墓牢与沉渊地城)
5. [幕次 II：凯尔特血棘古林与迷雾圣所 (Act II: Celtic Forest)](#5-幕次-ii凯尔特血棘古林与迷雾圣所)
6. [幕次 III：工业白骨熔炉与地核火山 (Act III: Industrial Volcano)](#6-幕次-iii工业白骨熔炉与地核火山)
7. [幕次 IV：黄铜发条与钟表机械塔 (Act IV: Brass Clockwork)](#7-幕次-iv黄铜发条与钟表机械塔)
8. [幕次 V：圣咏恶魔界与深渊大教堂 (Act V: Choral Demon Realm)](#8-幕次-v圣咏恶魔界与深渊大教堂)
9. [大型多乐章首领战架构与交互分轨机制 (Multi-Movement Boss Architecture)](#9-大型多乐章首领战架构与交互分轨机制)
10. [40 首完整曲目资产名录与配置矩阵 (Complete 40-Track Master Catalog)](#10-40-首完整曲目资产名录与配置矩阵)
11. [程序化合成引擎参考实现脚本 (Procedural Engine Implementation)](#11-程序化合成引擎参考实现脚本)
12. [动态混音、LUFS 响度与母带准则 (Mixing, Loudness & Mastering Standards)](#12-动态混音lufs-响度与母带准则)

---

## 1. 音频总监战略愿景与声音哲学

《沉渊回响》（*Echoes of the Deep*）是一款暗黑动作俯视角 Roguelike，其叙事核心围绕“冷蓝深渊”的因果轮回与“暖橙余辉”的破壁希望展开。本规划确立了全案 30+（实载 40 首）专属 OST 的总监级听觉方针：

1. **绝对唯一性（100% Unique Identity）**：
   拒绝“一套打击乐通用全场”或“换调不换皮”的廉价做法。五大幕次从底层调式（Dorian / Mixolydian / Locrian-Blues / Lydian-WholeTone / Phrygian Dominant）、合成器声学拓扑、音色物理介质到节奏律动基底，全面构筑互斥的听觉指纹。
2. **程序化与有机生命的统一（Procedural Yet Soulful）**：
   程序化音频不是死板的机械循环，而是基于数学规则的受控随机性。通过马尔可夫链旋律转移矩阵、欧几里得律动发生器（Euclidean Rhythms）、基于元胞自动机（Cellular Automata）的织体呼吸以及物理建模算法，实现既具严密数学美感又充满即兴张力的生命力。
3. **动态心流与战斗机制的咬合（Ludomusical Synchronization）**：
   BGM 绝非背景装饰，而是战斗机制的节拍隐喻。首领战的多乐章设计（Omen 序幕 → Clash 锋芒 → Enrage 狂暴 → Coda 终局）与首领血量阈值、弹幕密度和破韧硬直严格对齐；分轨（Stems）根据危险度（Threat Level）、虚弱状态（Stagger）、冲刺子弹时间（Bullet Time）进行自适应滤波与闪避。
4. **循环接缝无损隐匿（Seamless Modulo Wrapping）**：
   全部轨道在离线程序化烘焙时，采用“循环模缓冲区回绕技术”（Circular Modulo Tail-Wrapping），将尾部混响与残音自然重叠包裹回起始帧，实现首尾声道采样差严格归零（Sample Difference = 0.0000），消除任何可能导致沉浸感中断的跳音或爆音。

---

## 2. 五大幕次听觉宇宙架构速览

下表界定了五大幕次的核心音乐理论要素、音色主导介质与心流定位：

| 幕次 (Act) | 核心主题与环境 | 核心调式与和声体系 | 基础 BPM 范围 | 节拍律动 (Meter) | 主导音色介质与合成模型 | 情绪与战斗心理机制 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Act I** | **多利亚墓牢**<br>(Dorian Dungeon) | D / G 多利亚小调 (Dorian)<br>突出小三度与自然大六度 | 138 – 150 | 4/4 稳重平进<br>穿插 6/8、5/4、7/8 | 骨质钟鸣 FM、石墙脉冲、行走三角波贝斯、砂砾白噪打击 | 冰冷压抑、石壁回荡、旧王国守卫遗骨的苏醒与迟暮抵抗 |
| **Act II** | **凯尔特古林**<br>(Celtic Forest) | G 混合利底亚 (Mixolydian)<br>E 多利亚、凯尔特五声、空五度 Drone | 132 – 152 | 6/8、12/8 复合三连音<br>9/8、7/8 猎杀跳跃 | 卡普拉斯-斯特朗 (Karplus-Strong) 物理拨弦、FM 锡哨/风笛、宝思兰鼓 (Bodhrán) 弹跳 | 野性奔袭、迷雾追逐、荆棘跳跃、生机与隐秘杀机的交织 |
| **Act III** | **工业火山**<br>(Industrial Volcano) | A 洛克里亚 (Locrian)<br>C 弗里吉亚、减五度布鲁斯音阶 | 142 – 156 | 4/4 重机踏步<br>12/8 柴油摇摆、7/8 熔炉失衡 | 双曲正切饱和波折叠贝斯、金属砧击 FM 锣钟、高压蒸汽泄压噪脉冲 | 灼热窒息、重锤锻造、活塞连杆的碾压逼迫、不可逆的爆燃狂热 |
| **Act IV** | **黄铜发条**<br>(Brass Clockwork) | C / G 利底亚 (Lydian, #4)<br>全音阶 (Whole-Tone)、八声音阶 | 132 – 156 | 5/4 (3+2), 7/8 (2+2+3)<br>11/8, 5/8 奇数不对称律动 | 15ms 机械擒纵超短脉冲点击、多重锯齿黄铜群奏、非谐波发条排钟 FM | 严密数学秩序、钟摆倒计时压迫、冷酷机关算尽的机械绞杀 |
| **Act V** | **圣咏恶魔界**<br>(Choral Demon Realm) | D 弗里吉亚属调 (Phrygian Dominant)<br>双和声小调 (Byzantine)、减七和弦 | 134 – 162 | 4/4 帝国圣战进军<br>6/8 哀歌、7/8 撕裂仪式 | 5 段共振元音滤波人声合成器、巴洛克全音栓管风琴叠加、32Hz 毁灭次低音 | 亵渎庄严、哥特末日绝响、深渊意志的降临、绝望与超越的对决 |

---

## 3. 程序化合成引擎与 DSP 数学模型

所有 40 首曲目均由以下 5 套核心程序化算法引擎生成，算法完全暴露底层浮点数学，便于离线 Python 批量渲染或直接转译为 WebAudio AudioWorklet / C++ DSP 节点：

### 3.1 物理建模拨弦引擎 (Karplus-Strong Plucked String)
用于 Act II 凯尔特古林中的竖琴（Celtic Harp）、洋琴（Hammered Dulcimer）与骨弦琉特琴：

$$y[n] = x[n] + \rho \cdot \frac{y[n-L] + y[n-L-1]}{2}$$

- $L = \text{round}(f_s / f_0)$ 为根据目标基频计算的环形缓冲区延迟线长度。
- $\rho \in [0.985, 0.998]$ 为阻尼衰减系数，决定拨弦残响时长与木质共鸣。
- 激励源 $x[n]$ 采用高斯粉红噪声（Pink Noise Burst），持续时间为 $T_{\text{burst}} = 1.2 / f_0$，模拟真实指尖拨弦或木槌撞击。

### 3.2 质感金属与骨鸣 FM 算法 (Inharmonic FM Resonator)
用于 Act I 的石壁骨钟、Act III 的锻造铁砧与 Act IV 的机械排钟：

$$s(t) = A(t) \cdot \sin\left(2\pi f_c t + I(t) \cdot \sin(2\pi f_m t)\right)$$

- **骨钟配置（Act I Bone Chime）**：载波调制比 $f_m / f_c = 2.76$，调制指数 $I(t) = 3.5 \cdot e^{-t / 0.45}$，带来空灵清脆但泛音不协和的骨质脆击。
- **重型锻铁砧（Act III Anvil）**：$f_c = 220\text{Hz}, f_m = 612\text{Hz}$ ($f_m / f_c = 2.7818$)，多级串联调制，$I(t) = 5.2 \cdot e^{-t / 0.12}$，叠加入侵 transient 高通白噪，形成火花四溅的敲击感。
- **时钟报时钟鸣（Act IV Carillon）**：三级并联非谐波载波簇 $[1.0, 1.414, 2.76, 3.1415] \times f_c$，调制深度随高频指数递减，产生维多利亚钟楼的精密铜合金声。

### 3.3 模拟多重波折叠与非线性饱和 (Wavefolder & Tanh Distortion)
用于 Act III 火山工业低音与重型战阵推进器：

$$x_{\text{drive}}(t) = G \cdot x(t)$$

$$y(t) = \tanh\left( x_{\text{drive}}(t) - 0.4 \cdot \sin\left( 3 \cdot x_{\text{drive}}(t) \right) \right)$$

通过正弦反馈将超出临界幅度的波形顶部反折回低电平区，使得方波与锯齿波在保持坚实基频的同时，在 800Hz–3.5kHz 爆发极其炽热的奇偶次谐波，构建厚重如炽热熔岩的工业碾压感。

### 3.4 5 段共振峰合唱合成器 (Formant Filter Bank Vocal Model)
用于 Act V 恶魔大教堂的拉丁神圣圣咏与怨灵嘶吼：
通过将失谐锯齿波簇（Sawtooth Cluster，包含 $-7\text{cent}, 0, +8\text{cent}$ 三重振荡器）输入 5 段并联带通双极点 IIR 共振峰滤波器（2-Pole Bandpass Resonator Bank）：

$$H(z) = \sum_{k=1}^{5} \frac{g_k \cdot (1 - r_k) \cdot (1 - z^{-2})}{1 - 2r_k \cos(2\pi F_k / f_s) z^{-1} + r_k^2 z^{-2}}$$

- **暗黑弥撒“O”与“U”元音矩阵**：$F = [400\text{Hz}, 800\text{Hz}, 2200\text{Hz}, 2600\text{Hz}, 3200\text{Hz}]$，$r_k = 0.982$，$g_k = [1.0, 0.65, 0.25, 0.15, 0.08]$。
- 叠加 $4.8\text{Hz}$ 深度为 $18\text{cent}$ 的人类喉头震颤（Vibrato LFO）与高斯气流扰动，精确再现沉沦唱诗班的宏伟哀鸣。

### 3.5 欧几里得律动发生器 (Euclidean Rhythm Generator: $E(k, n)$)
用于各幕次复杂不对称切分节奏（如 Act IV 的 $E(5, 8)$、$E(7, 12)$ 与 Act I 的 $E(3, 8)$）：
依据布雷斯纳姆算法将 $k$ 个脉冲尽可能均匀地分布在 $n$ 个十六分音符栅格中，产生天然具有仪式感且永不索然无味的打击骨架：

$$R_i = \lfloor i \cdot n / k \rfloor \neq \lfloor (i - 1) \cdot n / k \rfloor \quad (\text{for } i \in [0, n-1])$$

---

## 4. 幕次 I：多利亚墓牢与沉渊地城 (Act I: Dorian Dungeon)

### 4.1 世界观声学映射
曙光域坠入裂谷的最浅层。冰冷水滴浸透的石灰岩拱券、累累白骨砌成的不熄回廊。声音色彩以**冷灰、暗青与骨白**为主。混响时间较长（$RT_{60} \approx 2.4\text{s}$），低频保留丰富但高频快速滚降，勾勒出幽深死寂的地牢空间。

### 4.2 音乐理论基底
- **调式**：D Dorian（D - E - F - G - A - B - C）。利用 Dm 到 G 大和弦（i - IV）的明暗交替，展现绝望石窟中未熄灭的骑士誓约。
- **特征音程**：根音 D 到自然六度 B 的大六度跳跃；辅以小三度 F 到空五度 A 的平稳步进。
- **微音调**：古毕达哥拉斯律（Pythagorean Tuning），纯五度无拍频纯净共振，使钟声带有冷峻的中世纪教堂肃杀感。

### 4.3 6 首关卡阶段曲目分轨设计

#### 1. `bgm_act1_stage1_crypt_threshold` — 墓门残响 (Threshold of the Forgotten Crypt)
- **调性 / 速度 / 节拍**：D Dorian · 138 BPM · 4/4 拍
- **合成拓扑**：
  - Lead：50% 方波单音，1.6kHz 二阶低通，轻微滑音（Portamento 25ms）。
  - Bass：纯净三角波行走贝斯，80Hz 次低音加固。
  - Perc：欧几里得 $E(3, 8)$ 步进底鼓 + 砂岩摩擦轻军鼓。
- **算法编曲机制**：一阶马尔可夫链驱动主音，在 D4-F4-A4-B4-A4 核心四音列间游走，每 8 小节加入一次随机八度音程跳跃。
- **互动分轨（Stems）**：
  - *Stem 1 (Stone Drone)*：持续 D1/A1 石壁共振底噪。
  - *Stem 2 (Tread Groove)*：底鼓与骨质敲击。
  - *Stem 3 (Chime Arp)*：稀疏散落的骨钟琶音。
  - *Stem 4 (Hero Lead)*：主多利亚誓约旋律。

#### 2. `bgm_act1_stage2_drowned_ossuary` — 溺骨幽廊 (Drowned Ossuary)
- **调性 / 速度 / 节拍**：G Dorian · 142 BPM · 4/4 拍
- **合成拓扑**：水下低通滤波脉冲波（600Hz LPF + 0.3 Q 尖峰），带立体声 180ms 抽头延迟（Ping-Pong Tap Delay）。
- **算法编曲机制**：水滴声以泊松分布（Poisson Process）随机触发（平均 2.4 次/秒），频率锁定在五声音阶（G5, Bb5, C6, D6, F6）。
- **游戏机制咬合**：配合溺水减速区域，低频贝斯带有正弦 LFO 侧链抽吸感（Sidechain Pumping）。

#### 3. `bgm_act1_stage3_hall_of_penitence` — 悔罪长厅 (Hall of Penitence)
- **调性 / 速度 / 节拍**：A Dorian · 144 BPM · 6/8 复合二拍子
- **合成拓扑**：双声部卡农对位合成器（Antiphonal Pulse Counterpoint），左右声道相位差 90 度，模拟长厅两侧石雕的互相对唱。
- **律动设计**：摇曳的 6/8 拍摇步步态（Dotted-Quarter = 48 BPM），重音落在第 1 拍与第 4 拍，烘托苦行修士的脚步。

#### 4. `bgm_act1_stage4_catacomb_labyrinth` — 迷途墓窟 (Catacomb Labyrinth)
- **调性 / 速度 / 节拍**：D Dorian · 146 BPM · 5/4 拍 (3+2 细分)
- **合成拓扑**：窄脉冲（12.5% Duty Cycle）迷宫琶音，快速高频闪烁；次低音每小节只在第 1 拍和第 4 拍爆发。
- **算法编曲机制**：利用元胞自动机（Rule 30）生成布尔步进序列，控制休止符的出现概率，制造拐角遭遇战的惊悚不定感。

#### 5. `bgm_act1_stage5_sepulcher_depths` — 殉誓深冢 (Sepulcher Depths)
- **调性 / 速度 / 节拍**：E Dorian · 148 BPM · 4/4 拍
- **合成拓扑**：十六分音符双倍速推进贝斯，结合 2.2kHz 带通扫频引线，高密度闭镲（Chipped Hi-Hat）持续十六分疾走。
- **心流设计**：怪物密度峰值关卡，旋律线提高八度进入 E5–G5–B5 高频区，拉满走位闪避的急促感。

#### 6. `bgm_act1_stage6_oubliette_descent` — 坠骨绝壁 (Oubliette Descent)
- **调性 / 速度 / 节拍**：B Dorian · 150 BPM · 7/8 拍 (2+2+3 结构)
- **合成拓扑**：重型失谐方波断奏，末尾 3 个十六分音符带持续音调下行弯音（Pitch Dive），模拟深井失重坠落。
- **承上启下**：曲末无声渐隐至 40Hz 超低频风声，直接衔接万骨之王守关大厅。

---

## 5. 幕次 II：凯尔特血棘古林与迷雾圣所 (Act II: Celtic Forest)

### 5.1 世界观声学映射
藤蔓纠缠的古老德鲁伊巨木森林、毒瘴弥漫的血荆祭坛。声学环境以**湿润草木、弹性筋膜与灵动空气**为主。空间混响适中（$RT_{60} \approx 1.4\text{s}$），但在中高频保留丰满的泛音空气感，宛若微风穿透针叶林。

### 5.2 音乐理论基底
- **调式**：G Mixolydian（G - A - B - C - D - E - F）与 E Dorian。降七音（F natural）消除古典导音的刻板终止，赋予旋律永不落地的无尽流浪感。
- **特征技法**：风笛持续低音（Open 5th Bagpipe Drone G1+D2）、爱尔兰装饰音（Cuts, Strikes, Rolls）算法模拟。
- **节拍骨架**：爱尔兰吉格舞曲（Double Jig 6/8 与 Slip Jig 9/8），以三连音细分为内在骨架的高速奔袭。

### 5.3 6 首关卡阶段曲目分轨设计

#### 1. `bgm_act2_stage1_mistbound_grove` — 雾生古林 (Mistbound Grove)
- **调性 / 速度 / 节拍**：G Mixolydian · 132 BPM · 6/8 拍
- **合成拓扑**：物理建模竖琴（Karplus-Strong）分解和弦 + 正弦波微颤锡哨（Vibrato 5.2Hz, Depth 12cent）。
- **算法编曲机制**：L-System 语法树生成多层次分形竖琴泛音列，随风向参数动态重组旋律枝丫。

#### 2. `bgm_act2_stage2_briar_wilds` — 血棘荒野 (Briar Wilds)
- **调性 / 速度 / 节拍**：E Dorian · 144 BPM · 6/8 复合二拍子
- **合成拓扑**：双振荡器锯齿仿小提琴（Saw-Fiddle）双音齐奏（Double Stops）+ 宝思兰膜鼓（Bodhrán）弹性音头滑移。
- **心流机制**：狂暴狼群冲撞时，低通滤波器瞬间全开，触发打击乐声部的三连音连击。

#### 3. `bgm_act2_stage3_druidic_standing_stones` — 巨石阵仪典 (Druidic Standing Stones)
- **调性 / 速度 / 节拍**：A Dorian · 136 BPM · 4/4 拍
- **合成拓扑**：低沉的空五度风笛长鸣底音（A1/E2），结合木质敲击乐器（Wood Clackers）与高通白噪声模拟的林间冷风。
- **仪式感编排**：旋律仅使用五声音阶（A - C - D - E - G），克制庄严，呼应古老誓约的苍凉记忆。

#### 4. `bgm_act2_stage4_wolfpack_run` — 狂狼夜奔 (Wolfpack Run)
- **调性 / 速度 / 节拍**：E Dorian · 152 BPM · 12/8 复合四拍子
- **合成拓扑**：高速疾驰的三连音马蹄律动（Gallop Beat），过载窄脉冲主音在声相极左与极右之间交替扑咬。
- **算法编曲机制**：贝斯音型在根音与五度音之间高频往复弹射，动态引入 16 分音符加花填充。

#### 5. `bgm_act2_stage5_weeping_willow_fen` — 泣柳泽国 (Weeping Willow Fen)
- **调性 / 速度 / 节拍**：D Dorian / Mixolydian 混合 · 138 BPM · 9/8 滑音吉格拍 (3+3+3)
- **合成拓扑**：水波颤音合成器（Chorused Sine Flute），伴随长延迟水洼回响，哀伤唯美的民族调式长线叙事。

#### 6. `bgm_act2_stage6_thorn_heart_canopy` — 荆冠穹顶 (Thorn Heart Canopy)
- **调性 / 速度 / 节拍**：G Mixolydian · 148 BPM · 7/8 拍 (2+2+3 结构)
- **合成拓扑**：错落有致的不对称木琴断奏，叠加狂暴的风噪扫频，预示暗林妖精的空中扑杀。

---

## 6. 幕次 III：工业白骨熔炉与地核火山 (Act III: Industrial Volcano)

### 6.1 世界观声学映射
钢铁重锤轰击铁砧、地核硫磺高压喷涌、熔融白骨沿铸造槽倾泻。声音质感**干燥、滚烫、过载、金属撞击**。反射特征为短反射高密度的金属密闭工坊声学（$RT_{60} \approx 0.8\text{s}$），充斥着极低频轰鸣与尖锐金属火花。

### 6.2 音乐理论基底
- **调式**：A 洛克里亚调式（A Locrian: A - Bb - C - D - Eb - F - G）结合减五度布鲁斯（A Blues）。
- **张力核心**：根音 A 与减五度 Eb 的三全音（Tritone）摩擦，构建令人神经紧绷的不可逆毁灭感。
- **律动形态**：重机活塞式的工业切分（Industrial Stomp），重音砸在反拍与附点位置，产生机床运转的沉重惯性。

### 6.3 6 首关卡阶段曲目分轨设计

#### 1. `bgm_act3_stage1_slag_gate` — 熔渣铁门 (Slag Gate Induction)
- **调性 / 速度 / 节拍**：A Locrian · 142 BPM · 4/4 拍
- **合成拓扑**：重度双曲正切饱和（Tanh Drive = 3.5）低音方波，配以每两拍一次的高压蒸汽泄压噪音频谱（8kHz 到 500Hz 快速衰减）。
- **音画同步**：蒸汽喷出时刻与场景喷火陷阱周期强绑定。

#### 2. `bgm_act3_stage2_bone_forge` — 白骨工坊 (Bone Forge Foundries)
- **调性 / 速度 / 节拍**：A Minor Blues · 146 BPM · 4/4 拍
- **合成拓扑**：FM 铁砧打击打击乐（Carrier 220Hz, Mod 612Hz, Index 4.8）置于 2、4 拍军鼓之上；蓝调过载芯片主音撕裂咆哮。
- **律动特色**：硬朗的布鲁斯切分摇摆，让玩家如同在飞溅铁水与锻锤之间起舞。

#### 3. `bgm_act3_stage3_sulfur_exhaust` — 硫磺排风廊 (Sulfur Exhaust Flue)
- **调性 / 速度 / 节拍**：C Phrygian · 148 BPM · 12/8 重工业摇摆 (Heavy Stride)
- **合成拓扑**：三连音重型柴油履带贝斯，高频加入尖锐带通滤波鸣音（Whistling Steam），制造气压表临界爆表的恐慌感。

#### 4. `bgm_act3_stage4_molten_crucible` — 熔金坩埚 (Molten Crucible)
- **调性 / 速度 / 节拍**：D Locrian · 150 BPM · 7/8 拍 (2+2+3 结构)
- **合成拓扑**：低沉的次低音岩浆沸腾气泡噪波，结合金属波折叠引线（Wavefolded Lead），在不均衡的 7/8 拍中滚涌。

#### 5. `bgm_act3_stage5_conveyor_inferno` — 传送带狱火 (Conveyor Inferno)
- **调性 / 速度 / 节拍**：E Phrygian · 154 BPM · 4/4 拍
- **合成拓扑**：十六分音符机械传送带高速镲片连续点击，失真铜管（Distorted Brass Synth）四度叠置重音切入。

#### 6. `bgm_act3_stage6_magma_vent_abyss` — 火口裂隙 (Magma Vent Abyss)
- **调性 / 速度 / 节拍**：F# Locrian · 156 BPM · 4/4 极速推进
- **合成拓扑**：极速双底鼓碎步（Thrash Double-Kick），半音阶下行滑音 Lead，烘托直通熔烬霸主熔岩池的终极死斗。

---

## 7. 幕次 IV：黄铜发条与钟表机械塔 (Act IV: Brass Clockwork)

### 7.1 世界观声学映射
维多利亚发条机械神迹、悬空摆动的巨型擒纵机构、数以万计精密咬合的黄铜齿轮。声学特征为**清脆、干燥、金属微瞬态极其清晰、声相精密分布**。混响空间带有高频金属管壁反射（Comb Filter Resonance），滴答作响，分毫不差。

### 7.2 音乐理论基底
- **调式**：C / G 利底亚调式（Lydian, 增四度 #4）与全音阶（Whole-Tone Scale）。增四度赋予机械天国一种神秘、超现实且无机质的冰冷优雅。
- **数学对位**：严格的时差对位法（Proportional Counterpoint），主副声部以 3:2 或 4:3 的节奏比率平行推进。
- **奇数拍律动**：全面采用 5/4、7/8、11/8 等非对称复合节拍，象征脱离人类自然步态的纯机械运动。

### 7.3 6 首关卡阶段曲目分轨设计

#### 1. `bgm_act4_stage1_pendulum_antechamber` — 钟摆前室 (Pendulum Antechamber)
- **调性 / 速度 / 节拍**：C Lydian · 132 BPM · 5/4 拍 (3+2 细分)
- **合成拓扑**：左右声道交替敲击的 15ms 极短高通机械点击（Tick-Tock Escapement Click），伴随高耸入云的黄铜五重奏垫底。
- **声相运动**：左右声道模拟真确的单摆运动（$\text{Pan}(t) = \sin(2\pi \cdot t \cdot \text{BPM} / 120)$）。

#### 2. `bgm_act4_stage2_gearwork_gallery` — 齿轮长廊 (Gearwork Gallery)
- **调性 / 速度 / 节拍**：G Lydian · 144 BPM · 7/8 拍 (2+2+3 结构)
- **合成拓扑**：三组独立周期的发条棘轮琶音（Arpeggiator），在 7/8 拍栅格上形成周期性相位重合（Phasing Effect），宛若大中小三级齿轮啮合。

#### 3. `bgm_act4_stage3_escapement_hall` — 擒纵机大厅 (Escapement Hall)
- **调性 / 速度 / 节拍**：D Lydian · 140 BPM · 11/8 拍 (3+3+3+2 细分)
- **合成拓扑**：非谐波机械排钟 FM 合成器，在复杂的 11/8 拍上奏出清脆剔透的几何形态八度琶音。

#### 4. `bgm_act4_stage4_automaton_barracks` — 机巧偶兵营 (Automaton Barracks)
- **调性 / 速度 / 节拍**：A Whole-Tone (全音阶) · 148 BPM · 4/4 机械进行曲
- **合成拓扑**：刚硬呆板的无表情进行曲步态，小军鼓采用金属弹簧模拟噪声，全音阶的和声悬浮抹消了一切人类温情。

#### 5. `bgm_act4_stage5_chrono_spire_ascent` — 时计尖塔巡天 (Chrono-Spire Ascent)
- **调性 / 速度 / 节拍**：E Lydian · 152 BPM · 12/8 复合拍子
- **合成拓扑**：飞速旋转的 32 分音符晶体发条轮奏，强劲的低音活塞在每一重拍踏响，营造攀登千仞钟塔的眩晕崇高感。

#### 6. `bgm_act4_stage6_perpetual_motion_vault` — 永动机秘室 (Perpetual Motion Vault)
- **调性 / 速度 / 节拍**：F Lydian · 156 BPM · 5/8 拍 (3+2 结构)
- **合成拓扑**：永不休止的衔尾蛇式莫比乌斯旋律线，动态调制滤波共振度 Q，将紧张度推升至皇家时计师的决战门前。

---

## 8. 幕次 V：圣咏恶魔界与深渊大教堂 (Act V: Choral Demon Realm)

### 8.1 世界观声学映射
深渊最深处的黑曜石大教堂、悬于虚空中的亵渎十字圣坛。巨型拱顶产生长达 $4.5\text{s}$ 的宏大天顶混响（Wet Reverberation），伴有低沉的虚空次声波震颤。声音本质是**崇高的亵渎、哥特式的末日弥撒与人声合唱的狂暴化**。

### 8.2 音乐理论基底
- **调式**：D 弗里吉亚属调（D Phrygian Dominant: D - Eb - F# - G - A - Bb - C）与拜占庭双和声小调（Double Harmonic Minor: D - Eb - F# - G - A - Bb - C#）。
- **张力核心**：小二度（Eb）与大三度（F#）之间形成的增二度（Augmented Second）悲怆跳跃，以及降二度导音带来的强烈宗教宿命压迫。
- **声学构架**：巴洛克管风琴（Pipe Organ Plenum）多音栓叠加与 5 段共振峰合唱团（Formant Choir）的多声部复调对位。

### 8.3 6 首关卡阶段曲目分轨设计

#### 1. `bgm_act5_stage1_obsidian_nave` — 黑曜石中殿 (Obsidian Nave)
- **调性 / 速度 / 节拍**：D Phrygian Dominant · 134 BPM · 4/4 拍
- **合成拓扑**：格里高利男声低沉念诵（350Hz/750Hz 元音共振）+ 32' 尺管风琴踏板长音（D1 36.7Hz），伴以遥远的重型丧钟引鸣。
- **空间体验**：立体声极度宽阔，中央留给玩家攻击与受击的干脆打击感。

#### 2. `bgm_act5_stage2_blood_stained_altar` — 血祭圣坛 (Blood-Stained High Altar)
- **调性 / 速度 / 节拍**：G Phrygian Dominant · 142 BPM · 4/4 拍
- **合成拓扑**：进击式十六分音符唱诗班短促断奏（Choir Staccato Stabs），管风琴狂风般的高速托卡塔（Toccata）下行跑动。

#### 3. `bgm_act5_stage3_choir_of_the_damned` — 怨灵咏叹廊 (Choir of the Damned)
- **调性 / 速度 / 节拍**：C Double Harmonic Minor · 146 BPM · 6/8 拍
- **合成拓扑**：女高音女巫尖啸般的合成共振引线（High Formant Lead），在双和声小调增二度音程上撕裂般滑行。

#### 4. `bgm_act5_stage4_pandemonium_cloisters` — 群魔回廊 (Pandemonium Cloisters)
- **调性 / 速度 / 节拍**：E Phrygian Dominant · 150 BPM · 7/8 拍 (2+2+3 结构)
- **合成拓扑**：异教仪式打击乐与恶魔低语（Whisper Noise Grain），不规则 7/8 拍强化理智丧失的疯狂心理战。

#### 5. `bgm_act5_stage5_abyssal_crucifix_spire` — 十字渊顶 (Abyssal Crucifix Spire)
- **调性 / 速度 / 节拍**：A Phrygian Dominant · 154 BPM · 4/4 拍
- **合成拓扑**：全开音栓管风琴大三和弦冲击波，配合重型军鼓双踩，展现审判日降临的浩荡威能。

#### 6. `bgm_act5_stage6_gate_of_perdition` — 永劫之门 (Gate of Perdition)
- **调性 / 速度 / 节拍**：D Harmonic Minor · 160 BPM · 12/8 终焉狂澜
- **合成拓扑**：合唱团、管风琴与高速芯片方波铜管全面齐奏，推向迎战原初骨帝的崇高悲壮绝顶。

---

## 9. 大型多乐章首领战架构与交互分轨机制

每幕各配置 **2 首专属长篇多乐章 Boss 史诗原声**（全案共 10 首大型 Boss 曲）。每个 Boss 曲目包含完整的叙事弧光与战斗机制映射：

### 9.1 乐章通用转换协议 (Movement Transition Protocol)
每个 Boss 曲目固定划分 3 至 4 个核心乐章，由游戏引擎内的战斗状态机触发，跨乐章切换采用**小节量化交叉淡化 + 专属相位瞬态扫频（Phase-Shift Stinger）**实现：

1. **Mov I: 序幕与显圣 (The Summoning / Omen)**
   - *机制*：Boss 破棺、登场过场动画、试探性首阶段（100% – 70% HP）。
   - *听觉*：中速、神秘、厚重低音 Drone 蓄势、骨钟或仪轨宣叙调、节奏相对克制。
2. **Mov II: 锋芒与缠斗 (Clashing Blades / Mechanical Escalation)**
   - *机制*：核心机制全开、弹幕与召唤物进场（70% – 35% HP）。
   - *听觉*：速度提升 8–12 BPM，对位副旋律激活，打击乐全开，律动推进感拉满。
3. **Mov III: 狂暴与破灭决战 (Enrage / Cataclysmic Climax)**
   - *机制*：狂暴转阶段、全屏大招、绝望搏杀（< 35% HP）。
   - *听觉*：极速拍子、调式转向减音阶或弗里吉亚、失真饱和拉满、合唱/管风琴/过载方波全力爆发。
4. **Mov IV: 沉沦尾声与余辉断响 (Mortis / Coda / Aftermath)**
   - *机制*：Boss 败亡击杀瞬间、残响消散、进入营地前的沉寂。
   - *听觉*：减速、孤寂的单音微光、回声在空旷空间中久久回荡、余辉大三和弦悄然收束。

---

### 9.2 10 大首领多乐章详细设计档案

#### 【Act I - Boss 1】`bgm_boss_act1_king_of_bones` — 万骨之王：永夜冕旒
- **实体**：`boss_king_of_bones`（手持骨枪王权的大殿旧帝）
- **乐章演进**：
  - *Mov I · 王棺苏醒 (Tomb Awakening)*：136 BPM · 4/4 · D Dorian。低音大教堂丧钟每 4 拍一击，低沉锯齿低吼，步履沉重。
  - *Mov II · 万戈铁阵 (Phalanx Charge)*：148 BPM · 4/4 · D Dorian。十六分音符双军鼓滚奏，枪阵突刺般的方波对位引线。
  - *Mov III · 灰烬冠冕 (Crown of Ash)*：156 BPM · 12/8 摇摆 · D Phrygian Dominant。全场骨牢碎裂，狂暴双踩底鼓，撕裂音高滑移。
  - *Mov IV · 碎骨挽歌 (Requiem of Bone)*：124 BPM · 3/4 · D Minor。王座崩塌，单声部骨钟长衰减，致敬战死的旧君。

#### 【Act I - Boss 2】`bgm_boss_act1_abyssal_colossus` — 沉渊石像：地核战栗
- **实体**：`boss_abyssal_colossus`（断层远古岩石巨构）
- **乐章演进**：
  - *Mov I · 沉眠巨石 (Slumbering Monolith)*：128 BPM · 4/4 · C Dorian。35Hz 次低音地震波动，石块摩擦颗粒噪波。
  - *Mov II · 崩裂践踏 (Seismic Stomp)*：138 BPM · 5/4 · C Dorian。震耳欲聋的第一拍地鸣，不对称节拍模拟巨像受损蹒跚。
  - *Mov III · 地芯过载 (Core Overload)*：150 BPM · 4/4 · C Locrian。地芯红热，高频锯齿过载狂鸣，巨石冲击波连续轰顶。

#### 【Act II - Boss 1】`bgm_boss_act2_dark_fairy` — 暗林妖精：荆棘毒宴
- **实体**：`boss_dark_fairy`（高速飞行毒雨领主）
- **乐章演进**：
  - *Mov I · 暮色诱歌 (Twilight Lullaby)*：140 BPM · 6/8 · F# Minor。精致优雅的羽管键琴芯片连珠琶音，高音迷雾萦绕。
  - *Mov II · 毒瘴旋舞 (Venomous Pirouette)*：154 BPM · 6/8 · F# Dorian。极速十六分音符风笛飞舞，高频刺激促使玩家频繁翻滚。
  - *Mov III · 血荆狂澜 (Briar Tempest)*：164 BPM · 12/8 · F# Harmonic Minor。毒天倾泻，暴风雨般的复合节拍，全屏穿梭压迫。
  - *Mov IV · 枯萎残翼 (Withered Wings)*：120 BPM · 3/4 · F# Aeolian。妖精碎裂成荧光磷粉，静谧竖琴音符缓缓飘散。

#### 【Act II - Boss 2】`bgm_boss_act2_ancient_treant` — 远古树妖：根系狂怒
- **实体**：`boss_ancient_treant`（血荆巨木本体）
- **乐章演进**：
  - *Mov I · 古壤初醒 (Awakening Soil)*：130 BPM · 4/4 · E Dorian。古老木质纤维断裂声，深沉地鼓律动。
  - *Mov II · 狂根地网 (Entangling Roots)*：144 BPM · 4/4 · E Dorian。藤条破地重击，锯齿贝斯疯狂切分跳跃。
  - *Mov III · 野性大爆发 (Primal Cataclysm)*：156 BPM · 5/4 · E Dorian / Altered。三对二多节奏狂暴重压，林海狂啸。

#### 【Act III - Boss 1】`bgm_boss_act3_cinder_overlord` — 熔烬霸主：铁血炉心
- **实体**：`boss_cinder_overlord`（重锤熔岩工坊主）
- **乐章演进**：
  - *Mov I · 地底风箱 (Bellows of the Pit)*：140 BPM · 4/4 · A Locrian。巨型风箱呼啸气流，沉重铁锤敲击。
  - *Mov II · 铁水奔流 (Torrent of Slag)*：152 BPM · 4/4 · A Minor Blues。速弹金属过载 Lead，烈焰全屏洗地打击。
  - *Mov III · 终焉熔喷 (Total Meltdown)*：162 BPM · 4/4 · A Phrygian。地火喷发，高速双踩极速冲锋，炉膛彻底破损。
  - *Mov IV · 炉渣沉寂 (Cold Slag)*：116 BPM · 4/4 · A Minor。蒸汽归于寂灭，微弱火星噼啪作响。

#### 【Act III - Boss 2】`bgm_boss_act3_volcanic_wyrm` — 地火魔蜥：炎流狂啸
- **实体**：`boss_volcanic_wyrm`（在熔岩河潜游的巨型长虫）
- **乐章演进**：
  - *Mov I · 潜渊火潮 (Magma Tides)*：136 BPM · 3/4 · D Phrygian。深渊低音震荡波浪，硫磺啸音划破黑暗。
  - *Mov II · 冲天破火 (Pyroclastic Breach)*：150 BPM · 6/8 · D Phrygian。巨龙跃出岩浆瀑布，重击与尖啸 Lead 撕裂苍穹。
  - *Mov III · 超温热核 (Thermonuclear Hell)*：160 BPM · 4/4 · D Locrian。全场沸腾，爆音震荡波横扫战场。

#### 【Act IV - Boss 1】`bgm_boss_act4_grand_horologist` — 皇家时计师：终焉发条
- **实体**：`boss_grand_horologist`（操控整座尖塔时间的机械主脑）
- **乐章演进**：
  - *Mov I · 精密校准 (Pristine Calibration)*：138 BPM · 5/4 · C Lydian。优雅的机械华尔兹，精密齿轮走时声。
  - *Mov II · 时间飞跃 (Time Acceleration)*：152 BPM · 7/8 · C Whole-Tone。时钟快进，黄铜铜管突发强音（Sforzando）打击。
  - *Mov III · 时空坍缩 (Temporal Collapse)*：165 BPM · 11/8 · C Octatonic。发条断裂飞溅，多节奏三层绞杀，终极混乱。
  - *Mov IV · 断簧长叹 (Broken Mainspring)*：108 BPM · 4/4 · C Minor。发条盒逐渐减速直至完全停摆，发出一声清脆齿轮解脱叹息。

#### 【Act IV - Boss 2】`bgm_boss_act4_iron_juggernaut` — 黄铜主宰：战争巨兽
- **实体**：`boss_iron_juggernaut`（全金属蒸汽履带战车）
- **乐章演进**：
  - *Mov I · 蒸汽蓄压 (Pressure Buildup)*：136 BPM · 4/4 · D Lydian。低频涡轮旋转加速，鸣笛警报回荡。
  - *Mov II · 钢铁冲撞 (Locomotive Charge)*：148 BPM · 6/8 · D Industrial。履带碾过碎石，沉雄撞角连环重击。
  - *Mov III · 锅炉爆裂 (Boiler Breach)*：160 BPM · 4/4 · D Chromatic。气阀全开，不可阻挡的末日冲锋。

#### 【Act V - Boss 1】`bgm_boss_act5_echo_matriarch` — 渊心母皇：虚妄弥撒
- **实体**：`boss_echo_matriarch`（深渊意志化身，虚实幻象主母）
- **乐章演进**：
  - *Mov I · 虚无怜悯颂 (Kyrie of the Void)*：138 BPM · 4/4 · D Phrygian Dominant。空灵女声共振峰合唱，虚幻的多相位分身呢喃。
  - *Mov II · 震怒之日 (Dies Irae)*：152 BPM · 4/4 · D Phrygian Dominant。狂暴管风琴轰鸣，祭司式狂热断奏重击。
  - *Mov III · 哀歌绝响 (Lacrimosa)*：140 BPM · 12/8 · D Dorian / Minor。如泣如诉的悲剧咏叹调，展现深渊吞噬旧文明的真相。
  - *Mov IV · 永恒回响 (Lux Aeterna)*：162 BPM · 4/4 · D Double Harmonic。母皇真身浮现，超现实光耀管风琴终结对决。

#### 【Act V - Boss 2】`bgm_boss_act5_bone_emperor_true_form` — 原初骨帝：终焉审判
- **实体**：`boss_bone_emperor`（轮回因果链的终点，全剧终极首领）
- **乐章演进**：
  - *Mov I · 天谴王座 (Throne of Damnation)*：144 BPM · 4/4 · Eb Phrygian Dominant。宏大帝王管风琴与男低音齐鸣，终极威严。
  - *Mov II · 末日铁骑 (Four Horsemen)*：158 BPM · 4/4 · Eb Minor。战马奔腾双踩 Gallop，多声部交响芯片乐极速对撞。
  - *Mov III · 诸界碎裂 (Shattered Cosmos)*：168 BPM · 7/8 · Eb Locrian。深渊弹幕风暴，声相极速旋转，全屏因果破灭。
  - *Mov IV · 深渊终默 (Silence of the Deep)*：84 BPM · 4/4 · Eb Major (Picardy Third)。因果链断裂，余辉终曲，温暖大三和弦抚平一切伤痛。

---

## 10. 40 首完整曲目资产名录与配置矩阵

以下为 30 首关卡阶段曲目 + 10 首大型首领曲目的主键名录、声学规格与叙事对应表：

| 资产 Key | 乐曲正式中文名 / 英文名 | 幕次 / 类型 | 速度 / 调式 / 节拍 | 核心合成拓扑与乐器 | 游戏心流与叙事功能 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`bgm_act1_stage1_crypt_threshold`** | 墓门残响 (Threshold of Crypt) | Act I 关卡 1 | 138 BPM / D Dorian / 4/4 | 50% 方波 + 骨钟 FM + 三角波贝斯 | 启程试炼，建立冷蓝深渊动作冒险初啼 |
| **`bgm_act1_stage2_drowned_ossuary`** | 溺骨幽廊 (Drowned Ossuary) | Act I 关卡 2 | 142 BPM / G Dorian / 4/4 | 水下低通脉冲 + 乒乓延迟滴落 | 泥沼积水区，黏滞而灵动的拉扯走位 |
| **`bgm_act1_stage3_hall_of_penitence`** | 悔罪长厅 (Hall of Penitence) | Act I 关卡 3 | 144 BPM / A Dorian / 6/8 | 双声部卡农方波 + 砂岩摩擦轻军鼓 | 苦行步履，中远距离法术与箭矢交火 |
| **`bgm_act1_stage4_catacomb_labyrinth`** | 迷途墓窟 (Catacomb Labyrinth) | Act I 关卡 4 | 146 BPM / D Dorian / 5/4 | 12.5% 窄脉冲 + 元胞休止符序列 | 拐角与陷阱密集区，5/4 拍错位心跳 |
| **`bgm_act1_stage5_sepulcher_depths`** | 殉誓深冢 (Sepulcher Depths) | Act I 关卡 5 | 148 BPM / E Dorian / 4/4 | 疾走十六分波形贝斯 + 带通扫频 | 精英怪暴击与密集包围战的急迫脱困 |
| **`bgm_act1_stage6_oubliette_descent`** | 坠骨绝壁 (Oubliette Descent) | Act I 关卡 6 | 150 BPM / B Dorian / 7/8 | 失谐方波断奏 + 下行滑音俯冲 | 垂直断层滑坠，首领战前的极限张力 |
| **`bgm_boss_act1_king_of_bones`** | 万骨之王：永夜冕旒 (King of Bones) | Act I 首领 1 | 136-156 BPM / D Dorian / 4乐章 | 骨钟轰鸣 + 铁戈对位 + 狂暴双踩 | 骨王三阶段枪阵冲击与持盾破阵曲 |
| **`bgm_boss_act1_abyssal_colossus`** | 沉渊石像：地核战栗 (Abyssal Colossus)| Act I 首领 2 | 128-150 BPM / C Dorian / 3乐章 | 35Hz 次低音 + 5/4 践踏 + 过载方波 | 巨像撼地重锤与冲击波全屏规避 |
| **`bgm_act2_stage1_mistbound_grove`** | 雾生古林 (Mistbound Grove) | Act II 关卡 1 | 132 BPM / G Mixolydian / 6/8 | 物理拨弦竖琴 + 微颤正弦锡哨 | 踏入迷雾古林，生机与冷冽共存的晨光 |
| **`bgm_act2_stage2_briar_wilds`** | 血棘荒野 (Briar Wilds) | Act II 关卡 2 | 144 BPM / E Dorian / 6/8 | 仿小提琴双音 + 宝思兰弹跳鼓点 | 荆棘杂草丛生，野兽猎群的初次围猎 |
| **`bgm_act2_stage3_druidic_standing_stones`**| 巨石阵仪典 (Standing Stones) | Act II 关卡 3 | 136 BPM / A Dorian / 4/4 | 空五度风笛长鸣 + 木质击打乐 | 远古遗迹残片探秘，神秘静穆时刻 |
| **`bgm_act2_stage4_wolfpack_run`** | 狂狼夜奔 (Wolfpack Run) | Act II 关卡 4 | 152 BPM / E Dorian / 12/8 | 三连音高频马蹄律动 + 扑咬切分 | 狼群连环冲锋，高频位移风筝拉扯战 |
| **`bgm_act2_stage5_weeping_willow_fen`** | 泣柳泽国 (Weeping Willow Fen) | Act II 关卡 5 | 138 BPM / D Dorian / 9/8 | 水波颤音笛 + 长延迟木质回荡 | 毒沼湿地，哀伤唯美的民族史诗情怀 |
| **`bgm_act2_stage6_thorn_heart_canopy`** | 荆冠穹顶 (Thorn Heart Canopy) | Act II 关卡 6 | 148 BPM / G Mixolydian / 7/8 | 不规则木琴断奏 + 狂暴风噪升华 | 攀登至巨树顶端，迎接飞天妖精 |
| **`bgm_boss_act2_dark_fairy`** | 暗林妖精：荆棘毒宴 (Dark Sylvan Fairy)| Act II 首领 1 | 140-164 BPM / F# Dorian / 4乐章| 羽管键琴芯片连珠 + 毒瘴啸音 | 妖精漫天毒雨与高频俯冲穿刺决战 |
| **`bgm_boss_act2_ancient_treant`** | 远古树妖：根系狂怒 (Ancient Treant) | Act II 首领 2 | 130-156 BPM / E Dorian / 3乐章 | 木质纤维撕裂声 + 多节奏狂暴重压 | 巨型树妖全屏缠绕根系拔地而起 |
| **`bgm_act3_stage1_slag_gate`** | 熔渣铁门 (Slag Gate Induction) | Act III 关卡 1 | 142 BPM / A Locrian / 4/4 | Tanh 饱和低音 + 泄压高压白噪 | 踏入地热工坊，高压阀门与高温烘烤 |
| **`bgm_act3_stage2_bone_forge`** | 白骨工坊 (Bone Forge Foundries) | Act III 关卡 2 | 146 BPM / A Blues / 4/4 | 锻铁 FM 砧击 + 蓝调过载方波 Lead | 铁匠锤击重金属律动，机关火炮轰炸 |
| **`bgm_act3_stage3_sulfur_exhaust`** | 硫磺排风廊 (Sulfur Exhaust Flue) | Act III 关卡 3 | 148 BPM / C Phrygian / 12/8 | 柴油履带贝斯 + 尖锐高压蒸汽啸音 | 狭窄回廊窒息跑图，全场环境热浪损血 |
| **`bgm_act3_stage4_molten_crucible`** | 熔金坩埚 (Molten Crucible) | Act III 关卡 4 | 150 BPM / D Locrian / 7/8 | 气泡沸腾噪波 + 波折叠失谐旋律 | 跃迁悬浮铁板，7/8 拍热力失衡震荡 |
| **`bgm_act3_stage5_conveyor_inferno`** | 传送带狱火 (Conveyor Inferno) | Act III 关卡 5 | 154 BPM / E Phrygian / 4/4 | 传送带连续镲片 + 失真铜管群奏 | 强制位移传送带上的极限走位交锋 |
| **`bgm_act3_stage6_magma_vent_abyss`** | 火口裂隙 (Magma Vent Abyss) | Act III 关卡 6 | 156 BPM / F# Locrian / 4/4 | 双踩极速 Thrash 鼓点 + 下行半音 | 深入地心熔炉核心前的极限热浪冲刺 |
| **`bgm_boss_act3_cinder_overlord`** | 熔烬霸主：铁血炉心 (Cinder Overlord) | Act III 首领 1 | 140-162 BPM / A Blues / 4乐章 | 巨型风箱起伏 + 狂暴熔岩浪潮 Lead | 锻造巨锤全屏砸击与熔浆倒灌生死局 |
| **`bgm_boss_act3_volcanic_wyrm`** | 地火魔蜥：炎流狂啸 (Volcanic Wyrm) | Act III 首领 2 | 136-160 BPM / D Phrygian / 3乐章| 次低音深浪 + 破空喷火啸音 | 巨型地龙翻滚钻地与喷发熔岩爆破 |
| **`bgm_act4_stage1_pendulum_antechamber`**| 钟摆前室 (Pendulum Antechamber) | Act IV 关卡 1 | 132 BPM / C Lydian / 5/4 | 擒纵左右摆动点击 + 黄铜五重奏 | 踏入黄铜尖塔，宏伟而冷酷的机械神殿 |
| **`bgm_act4_stage2_gearwork_gallery`** | 齿轮长廊 (Gearwork Gallery) | Act IV 关卡 2 | 144 BPM / G Lydian / 7/8 | 棘轮三层对位琶音 + 齿轮啮合杂音 | 旋转齿轮跳跃机制，严丝合缝的打击感 |
| **`bgm_act4_stage3_escapement_hall`** | 擒纵机大厅 (Escapement Hall) | Act IV 关卡 3 | 140 BPM / D Lydian / 11/8 | 非谐波机械排钟 FM + 踏板长低音 | 11/8 拍怪诞算术美感，机关陷阱阵列 |
| **`bgm_act4_stage4_automaton_barracks`** | 机巧偶兵营 (Automaton Barracks) | Act IV 关卡 4 | 148 BPM / A Whole-Tone / 4/4 | 金属弹簧机械军鼓 + 全音阶冷漠行进| 机械偶兵方阵齐射，绝对服从的杀戮纪律 |
| **`bgm_act4_stage5_chrono_spire_ascent`**| 时计尖塔巡天 (Chrono-Spire Ascent) | Act IV 关卡 5 | 152 BPM / E Lydian / 12/8 | 32 分晶体飞旋琶音 + 活塞重击底鼓 | 螺旋飞跃升降梯，云海之上的金属齿轮 |
| **`bgm_act4_stage6_perpetual_motion_vault`**| 永动机秘室 (Perpetual Vault) | Act IV 关卡 6 | 156 BPM / F Lydian / 5/8 | 莫比乌斯无休止旋律 + 共振峰扫动 | 无解能量闭环，倒计时压迫直至爆表 |
| **`bgm_boss_act4_grand_horologist`** | 皇家时计师：终焉发条 (Grand Horologist)| Act IV 首领 1 | 138-165 BPM / C Lydian / 4乐章 | 发条精密华尔兹 + 减速断簧哀鸣 | 时间加速与倒流机制的宿命对决 |
| **`bgm_boss_act4_iron_juggernaut`** | 黄铜主宰：战争巨兽 (Iron Juggernaut) | Act IV 首领 2 | 136-160 BPM / D Lydian / 3乐章 | 蒸汽涡轮增压轰鸣 + 履带碾压击 | 全屏蒸汽喷发与不可格挡铁骑狂冲 |
| **`bgm_act5_stage1_obsidian_nave`** | 黑曜石中殿 (Obsidian Nave) | Act V 关卡 1 | 134 BPM / D Phrygian Dom / 4/4 | 格里高利低沉男声 + 32' 尺管风琴 | 步入深渊大教堂，亵渎的庄严恐惧 |
| **`bgm_act5_stage2_blood_stained_altar`** | 血祭圣坛 (Blood-Stained Altar) | Act V 关卡 2 | 142 BPM / G Phrygian Dom / 4/4 | 唱诗班短促断奏 + 管风琴托卡塔急进 | 恶魔信徒狂热血祭，全屏血弹幕交织 |
| **`bgm_act5_stage3_choir_of_the_damned`** | 怨灵咏叹廊 (Choir of Damned) | Act V 关卡 3 | 146 BPM / C Double Harmonic / 6/8 | 5段共振女高音啸叫 + 增二度撕裂音 | 怨灵幽浮穿墙猎杀，悲怆与疯狂并进 |
| **`bgm_act5_stage4_pandemonium_cloisters`**| 群魔回廊 (Pandemonium Cloisters)| Act V 关卡 4 | 150 BPM / E Phrygian Dom / 7/8 | 仪式木石打击乐 + 恶魔反转呢喃 | 7/8 拍混沌仪式，多方向恶魔突袭 |
| **`bgm_act5_stage5_abyssal_crucifix_spire`**| 十字渊顶 (Crucifix Spire) | Act V 关卡 5 | 154 BPM / A Phrygian Dom / 4/4 | 全音栓管风琴冲击波 + 帝国进行鼓 | 直通王座的长阶，崇高末世进军曲 |
| **`bgm_act5_stage6_gate_of_perdition`** | 永劫之门 (Gate of Perdition) | Act V 关卡 6 | 160 BPM / D Harmonic Minor / 12/8| 合唱团 + 管风琴 + 极速方波全开 | 终局大门崩裂，决战原初骨帝终极之誓 |
| **`bgm_boss_act5_echo_matriarch`** | 渊心母皇：虚妄弥撒 (Echo Matriarch) | Act V 首领 1 | 138-162 BPM / D Phrygian Dom / 4乐章| 怜悯颂女声 + 震怒之日管风琴狂澜 | 心智干扰与分身镜像的灵魂级超度战 |
| **`bgm_boss_act5_bone_emperor_true_form`**| 原初骨帝：终焉审判 (Bone Emperor) | Act V 首领 2 | 144-168 BPM / Eb Phrygian / 4乐章 | 帝王全栓管风琴 + 末世双踩 + 终默余辉 | 终结整个轮回因果链的史诗最高潮 |

---

## 11. 程序化合成引擎参考实现脚本

为确保本规划不仅停留在文字层面，本工程配套实现了可在离线环境下自动合成、验证与导出的 Python 程序化渲染脚本 `scripts/synthesize-procedural-acts-ost.py`。其核心生成流水线包含：

1. **统一调式音阶映射库**（涵盖 Dorian、Mixolydian、Locrian-Blues、Lydian、Phrygian Dominant 等所有 5 幕次音阶与微音程）。
2. **多态振荡器与谐波塑造**（正弦、方波可调占空比、三角波、带阻尼锯齿、高斯与粉红噪波）。
3. **物理建模与滤波网络**（Karplus-Strong 拨弦算法、非谐波 FM 骨钟/铁砧算法、5 段共振峰合唱带通滤波）。
4. **环形模缓冲区无损回绕算法**（Circular Modulo Buffer Wrapping），在多周期整数小节渲染完毕后，提取尾部释放残响与开篇采样无损相加，确保两端采样差绝对为 0，百分之百无断点无缝循环。
5. **广播级动态余量控制**（True Peak Limiting），全案统一归一化至峰值 0.84（-1.5 dBFS），为 Vorbis OGG MDCT 变换留足重建净空，彻底杜绝解码溢出破音。

---

## 12. 动态混音、LUFS 响度与母带准则

### 12.1 响度标准 (Target Loudness & Peak Headroom)
- **集成响度目标**：$-15.0 \pm 0.8\text{ LUFS}$（符合现代 HTML5 / 独立客户端最佳听感）。
- **真实峰值上限 (True Peak Max)**：$-1.2\text{ dBFS}$（即波形幅值绝对值 $\le 0.87$），严禁出现数字 0dBFS 截顶。
- **动态范围 (Dynamic Range / LRA)**：
  - 关卡探索曲目：$\text{LRA} \approx 6.5\text{ LU}$，保持稳定的动作心流推力。
  - 多乐章首领曲目：$\text{LRA} \approx 11.5\text{ LU}$，从序幕的静穆到狂暴决战的爆发拉满情感戏剧张力。

### 12.2 战斗实时侧链闪避与交互滤波矩阵 (Interactive Ducking & Filtering)
游戏音频总线（Audio Bus）实施如下交互规则：

```
[Master Music Bus]
       │
       ├─── (Boss Teaser SFX Trigger) ───> Duck -4.0 dB (Release: 180ms)
       │
       ├─── (Hero Critical Low HP < 25%) ─> 12dB/oct Low-Pass Sweep to 450Hz (Sub-Heartbeat Emphasis)
       │
       ├─── (Spacebar Dash Bullet-Time) ──> Pitch Bend down 400 cents + Tape Saturation Wet 100%
       │
       └─── (Boss Phase Change / Enrage) ─> Master Stinger Overlay + High-Pass Filter Lift
```

1. **关键打击避让**：当触发 `sfx_crit`（暴击）或 `sfx_boss_phase`（转阶段）等高能量瞬态时，Music 总线高频瞬时闪避 2.5 dB，持续 120ms 后平滑恢复，确保打击声学穿透力。
2. **残血空间收缩**：玩家血量跌破 25% 触发低血濒死心跳时，BGM 自动切入 450Hz 低通滤波模式（低沉心跳隆隆作响），当脱离危险时滤波频率在 1.5 秒内渐开回 20kHz。
3. **空格冲刺子弹时间（Bullet Time）**：触发完美闪避时，音乐采样回放速率平滑下沉 30%（约降 4 个半音），同时叠加轻微法兰齐混响，烘托超感知时间凝固体验。

---

## 13. 下游工程交付与资产校验清单

- **设计规范落盘位置**：
  - `echoes-of-the-deep/design/procedural-music-identities-ost-bible.md`
  - `publish-unity-game/design/procedural-music-identities-ost-bible.md`
- **合成引擎实现脚本**：
  - `echoes-of-the-deep/scripts/synthesize-procedural-acts-ost.py`
- **生成产物清单**：
  - 资产注册至 `echoes-of-the-deep/assets/audio/procedural-ost-manifest.json`
  - 包含 40 首纯算法原创曲目，具备完整的 `key`、`act`、`bpm`、`mode`、`durationMs`、`category` 等元数据，供前端及游戏服务器按幕次波次随心调度！
