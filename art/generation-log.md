# 生成日志 — 定制美术（seedream_5.0_pro）

> 本文件记录每张定制图的提示词、生成返回 URL、本地源文件与运行时文件的对应关系。
> CC0 / CC-BY 基底素材的来源与许可见 `assets/licenses.md`，不在本日志内重复。

- 模型：`seedream_5.0_pro`
- 生成时间（批）：2026-12-08T12:57:36+00:00
- 运行时派生图：`assets/art/runtime/`（1280x720 背景 / 512x512 肖像，LANCZOS 缩放）；源图保留在 `assets/art/` 原目录。

| Key | ID | 类别 | 源文件 | 运行时文件 | 生成 URL |
| --- | --- | --- | --- | --- | --- |
| `menu_main` | `scene_main_menu` | scenes | `assets/art/menu_main.png` | `assets/art/runtime/menu_main.png` | https://aka.doubaocdn.com/s/pT2i3O2Mjm |
| `camp_rest` | `scene_camp_rest` | scenes | `assets/art/camp_rest.png` | `assets/art/runtime/camp_rest.png` | https://aka.doubaocdn.com/s/Lvju2pwQsZ |
| `hero_warrior` | `hero_warrior` | heroes | `assets/art/heroes/hero_warrior.png` | `assets/art/runtime/heroes/hero_warrior.png` | https://aka.doubaocdn.com/s/By12qmsRen |
| `hero_ranger` | `hero_ranger` | heroes | `assets/art/heroes/hero_ranger.png` | `assets/art/runtime/heroes/hero_ranger.png` | https://aka.doubaocdn.com/s/7M5fiYxkjp |
| `hero_mage` | `hero_mage` | heroes | `assets/art/heroes/hero_mage.png` | `assets/art/runtime/heroes/hero_mage.png` | https://aka.doubaocdn.com/s/qMWhmdlCYC |
| `commander_vicar` | `commander_vicar` | commanders | `assets/art/commanders/commander_vicar.png` | `assets/art/runtime/commanders/commander_vicar.png` | https://aka.doubaocdn.com/s/i9uGKjQnjI |
| `boss_dark_fairy` | `boss_dark_fairy` | bosses | `assets/art/bosses/boss_dark_fairy.png` | `assets/art/runtime/bosses/boss_dark_fairy.png` | https://aka.doubaocdn.com/s/kgv2VDv9UX |
| `boss_abyssal_colossus` | `boss_abyssal_colossus` | bosses | `assets/art/bosses/boss_abyssal_colossus.png` | `assets/art/runtime/bosses/boss_abyssal_colossus.png` | https://aka.doubaocdn.com/s/g5UpFrQCGG |
| `boss_king_of_bones` | `boss_king_of_bones` | bosses | `assets/art/bosses/boss_king_of_bones.png` | `assets/art/runtime/bosses/boss_king_of_bones.png` | https://aka.doubaocdn.com/s/Xen7qlrttd |
| `boss_echo_matriarch` | `boss_echo_matriarch` | bosses | `assets/art/bosses/boss_echo_matriarch.png` | `assets/art/runtime/bosses/boss_echo_matriarch.png` | https://aka.doubaocdn.com/s/wUK9VvQx8j |
| `biome_drowned_necropolis` | `biome_drowned_necropolis` | biomes | `assets/art/biomes/biome_drowned_necropolis.png` | `assets/art/runtime/biomes/biome_drowned_necropolis.png` | https://aka.doubaocdn.com/s/FktVQWWmRY |
| `biome_briar_wilds` | `biome_briar_wilds` | biomes | `assets/art/biomes/biome_briar_wilds.png` | `assets/art/runtime/biomes/biome_briar_wilds.png` | https://aka.doubaocdn.com/s/7mU3ebmIf8 |
| `biome_bone_forge` | `biome_bone_forge` | biomes | `assets/art/biomes/biome_bone_forge.png` | `assets/art/runtime/biomes/biome_bone_forge.png` | https://aka.doubaocdn.com/s/PirIkxjnIm |
| `biome_echo_corridor` | `biome_echo_corridor` | biomes | `assets/art/biomes/biome_echo_corridor.png` | `assets/art/runtime/biomes/biome_echo_corridor.png` | https://aka.doubaocdn.com/s/q58JiOcyCl |
| `biome_tidal_caverns` | `biome_tidal_caverns` | biomes | `assets/art/biomes/biome_tidal_caverns.png` | `assets/art/runtime/biomes/biome_tidal_caverns.png` | https://aka.doubaocdn.com/s/Guia2bz0uF |
| `biome_spire_ruins` | `biome_spire_ruins` | biomes | `assets/art/biomes/biome_spire_ruins.png` | `assets/art/runtime/biomes/biome_spire_ruins.png` | https://aka.doubaocdn.com/s/Ve84nX3tB6 |

## 提示词留档

### `scene_main_menu` — 主菜单主视觉

- 类别：scenes；类型：image；用途：主菜单背景；标题文字由引擎后期排版，图内不含文字
- 源图：`assets/art/menu_main.png`；运行时：`assets/art/runtime/menu_main.png`
- 生成 URL：https://aka.doubaocdn.com/s/pT2i3O2Mjm

```text
精致16-bit像素艺术，暗黑地牢奇幻俯视动作Roguelike主菜单主视觉，16:9宽幅。画面：黑水岸边俯望无终裂谷，半淹的歪斜墓碑与沉入深渊的尖塔废墟，细雾，冷水中缓慢的倒影；近岸三名兜帽残响战士背影并立；右下角一小堆营火余辉，暖橙色轮廓光仅作小面积点缀；画面上方与中央留出大片平静暗空，供后期代码排版标题。主色冷蓝灰、苔绿、锈骨色。像素簇清晰、抖动阴影，1280x720下清楚可读。画面中不出现任何文字、字母、数字、水印、emoji、UI边框。
```

### `scene_camp_rest` — 营地休息页背景

- 类别：scenes；类型：image；用途：两轮回显之间的休息营地背景；篝火光圈为安全边界视觉
- 源图：`assets/art/camp_rest.png`；运行时：`assets/art/runtime/camp_rest.png`
- 生成 URL：https://aka.doubaocdn.com/s/Lvju2pwQsZ

```text
精致16-bit像素艺术，16:9营地休息页背景。沉渊深处黑水边缘的粗石木架暂息营地：中央篝火，暖橙色光圈是回声不敢踏入的安全边界；旁侧铁匠棚、晾着药草的青苔木架、雾中守望箭塔剪影，木箱与摞起的轮回残页。四周黑暗为冷蓝灰与苔绿，氛围温暖而忧郁。像素簇清晰，1280x720可读。不出现正对镜头的人物，不出现任何文字、字母、水印、emoji。
```

### `hero_warrior` — 剑卫

- 类别：heroes；类型：portrait；用途：剑卫 Bladewarden 选人/营地肖像；盾+剑轮廓可映射俯视角单位
- 源图：`assets/art/heroes/hero_warrior.png`；运行时：`assets/art/runtime/heroes/hero_warrior.png`
- 生成 URL：https://aka.doubaocdn.com/s/By12qmsRen

```text
精致16-bit像素艺术，单人半身立绘，方形构图，背景纯暗。角色：剑卫Bladewarden，近战盾卫老兵，宽肩，左臂凹陷钢筝形盾牌，右手带旧短剑，磨损蓝钢板甲内搭苔绿锁子衣，短深色头发，脸上有旧疤，表情沉毅；盾面一枚余辉暖橙铆钉作小面积强调，冷蓝灰照明。装备轮廓清晰，可映射到俯视角游戏。居中单人，无其他人物。不出现文字、字母、水印、emoji。
```

### `hero_ranger` — 游猎

- 类别：heroes；类型：portrait；用途：游猎 Wildstrider 选人/营地肖像；弓与箭袋轮廓可映射俯视角单位
- 源图：`assets/art/heroes/hero_ranger.png`；运行时：`assets/art/runtime/heroes/hero_ranger.png`
- 生成 URL：https://aka.doubaocdn.com/s/7M5fiYxkjp

```text
精致16-bit像素艺术，单人半身立绘，方形构图，背景暗蓝灰带淡淡苔绿雾。角色：游猎Wildstrider，瘦削矫健身形，苔绿兜帽斗篷内搭冷色皮甲，反曲弓斜持，箭袋插羽箭，眼神警觉狭长，面容风霜。装备轮廓清晰，可映射到俯视角游戏。居中单人，无其他人物。不出现文字、字母、水印、emoji。
```

### `hero_mage` — 符法师

- 类别：heroes；类型：portrait；用途：符法师 Runeweaver 选人/营地肖像；铭文纹路与残页袋为身份线索
- 源图：`assets/art/heroes/hero_mage.png`；运行时：`assets/art/runtime/heroes/hero_mage.png`
- 生成 URL：https://aka.doubaocdn.com/s/qMWhmdlCYC

```text
精致16-bit像素艺术，单人半身立绘，方形构图，背景纯暗。角色：符法师Runeweaver，纤瘦身板，深蓝灰长袍配锈骨色铭文镶边，指尖与领口残留淡青色铭文灼烧纹路，随身小皮袋装残页，神情观察而平静。装备轮廓清晰，可映射到俯视角游戏。居中单人，无其他人物。不出现文字、字母、水印、emoji。
```

### `commander_vicar` — 深渊代理

- 类别：commanders；类型：portrait；用途：三人对抗模式指挥官肖像；腐化影子为阵营视觉线索
- 源图：`assets/art/commanders/commander_vicar.png`；运行时：`assets/art/runtime/commanders/commander_vicar.png`
- 生成 URL：https://aka.doubaocdn.com/s/i9uGKjQnjI

```text
精致16-bit像素艺术，单人半身肖像，方形构图，背景纯暗。角色：深渊代理Vicar of the Deep，旧守誓军第一副将回声，高挺克制的身形，锈骨色军官长大衣内搭冷蓝灰旧甲，面容苍白而沉稳，肩后拖出一缕与本体不符的暗紫灰腐化影子，一手按在佩剑柄上；冷而有威严的压迫感，没有外露怪物特征。居中单人，无其他人物。不出现文字、字母、水印、emoji。
```

### `boss_dark_fairy` — 暗林妖精

- 类别：bosses；类型：portrait；用途：Boss 战预告与结算肖像；荆棘翅膀/花冠对应荆棘祭坛荒野
- 源图：`assets/art/bosses/boss_dark_fairy.png`；运行时：`assets/art/runtime/bosses/boss_dark_fairy.png`
- 生成 URL：https://aka.doubaocdn.com/s/kgv2VDv9UX

```text
精致16-bit像素艺术，单人Boss肖像，方形构图，背景暗荆棘。角色：暗林妖精Dark Fairy，浮空纤细身形，残破苔绿与浅色叶片长裙，碎裂虫翼般的荆棘翅膀，黯淡花冠，被侵蚀的倦怠眼眸，身周浮着微弱孢子光点；苔绿、冷蓝灰与暗锈色调。居中单人，无其他人物。不出现文字、字母、水印、emoji。
```

### `boss_abyssal_colossus` — 深渊巨像

- 类别：bosses；类型：portrait；用途：Boss 战预告与结算肖像；甲片拼合空架+核心微光
- 源图：`assets/art/bosses/boss_abyssal_colossus.png`；运行时：`assets/art/runtime/bosses/boss_abyssal_colossus.png`
- 生成 URL：https://aka.doubaocdn.com/s/g5UpFrQCGG

```text
精致16-bit像素艺术，单人Boss肖像，方形构图，背景暗熔炉。角色：深渊巨像Abyssal Colossus，由无数锈蚀旧甲片、盾牌与残兵器拼合的高大轮廓，胸甲内部是空无一物的空架，核心透出一点余辉暖橙微光；冷钢与锈骨色调，肩甲带旧链。居中单人，无其他人物。不出现文字、字母、水印、emoji。
```

### `boss_king_of_bones` — 万骨之王

- 类别：bosses；类型：portrait；用途：Boss 战预告与结算肖像；骨冠+断裂佩剑对应守誓主将
- 源图：`assets/art/bosses/boss_king_of_bones.png`；运行时：`assets/art/runtime/bosses/boss_king_of_bones.png`
- 生成 URL：https://aka.doubaocdn.com/s/Xen7qlrttd

```text
精致16-bit像素艺术，单人Boss肖像，方形构图，背景暗墓园。角色：万骨之王King of Ten Thousand Bones，戴锈蚀骨冠的骸骨老将，破碎守誓者胸甲，持断裂佩剑，空洞眼窝中有冷蓝灰回声微光，旧式军人直立姿态；锈骨、冷蓝灰色调。居中单人，无其他人物。不出现文字、字母、水印、emoji。
```

### `boss_echo_matriarch` — 渊心回响

- 类别：bosses；类型：portrait；用途：深层 Boss 预告与结算肖像；多重叠面+胸口余辉丝线
- 源图：`assets/art/bosses/boss_echo_matriarch.png`；运行时：`assets/art/runtime/bosses/boss_echo_matriarch.png`
- 生成 URL：https://aka.doubaocdn.com/s/wUK9VvQx8j

```text
精致16-bit像素艺术，单人Boss肖像，方形构图，背景暗回廊镜像。角色：渊心回响Echo Matriarch，历代阵亡残响记忆聚合体，半透明层叠女性剪影，边缘分裂成多张重叠的幽灵面孔与镜像轮廓，冷蓝灰与苍白雾气，胸口一根细余辉暖橙丝线。居中单人，无其他人物。不出现文字、字母、水印、emoji。
```

### `biome_drowned_necropolis` — 溺亡墓园

- 类别：biomes；类型：background；用途：区域背景/转场插画；齐踝黑水、斜碑浮棺、慢半拍倒影
- 源图：`assets/art/biomes/biome_drowned_necropolis.png`；运行时：`assets/art/runtime/biomes/biome_drowned_necropolis.png`
- 生成 URL：https://aka.doubaocdn.com/s/FktVQWWmRY

```text
精致16-bit像素艺术，16:9区域环境背景，俯视角Roguelike可平铺场景基调。溺亡墓园：齐踝黑水，歪斜墓碑与浮棺，湿墙苔痕，水面倒影比本体慢半拍；主色冷蓝灰与苔绿，薄雾。像素簇清晰，1280x720可读。不出现人物、不出现文字、字母、水印、emoji。
```

### `biome_briar_wilds` — 荆棘祭坛荒野

- 类别：biomes；类型：background；用途：区域背景/转场插画；血色荆棘、旧教石台、残幡
- 源图：`assets/art/biomes/biome_briar_wilds.png`；运行时：`assets/art/runtime/biomes/biome_briar_wilds.png`
- 生成 URL：https://aka.doubaocdn.com/s/7mU3ebmIf8

```text
精致16-bit像素艺术，16:9区域环境背景，俯视角Roguelike可平铺场景基调。荆棘祭坛荒野：血色暗荆棘缠绕旧教石台，残幡断旗，暗红植被，零星野火花斑；锈骨色石与苔绿、暗锈红。像素簇清晰，1280x720可读。不出现人物、不出现文字、字母、水印、emoji。
```

### `biome_bone_forge` — 熔骨工坊

- 类别：biomes；类型：background；用途：区域背景/转场插画；赤红熔沟、骸骨构件、悬锤风箱
- 源图：`assets/art/biomes/biome_bone_forge.png`；运行时：`assets/art/runtime/biomes/biome_bone_forge.png`
- 生成 URL：https://aka.doubaocdn.com/s/PirIkxjnIm

```text
精致16-bit像素艺术，16:9区域环境背景，俯视角Roguelike可平铺场景基调。熔骨工坊：赤红熔沟、骸骨构件、悬锤与风箱火光，铁渣碎屑，热浪扭曲；锈骨与冷钢为主，余辉暖橙仅用于熔沟火光。像素簇清晰，1280x720可读。不出现人物、不出现文字、字母、水印、emoji。
```

### `biome_echo_corridor` — 回声回廊

- 类别：biomes；类型：background；用途：区域背景/转场插画；重复拱门、墙面残像、雾状波纹、熄灯
- 源图：`assets/art/biomes/biome_echo_corridor.png`；运行时：`assets/art/runtime/biomes/biome_echo_corridor.png`
- 生成 URL：https://aka.doubaocdn.com/s/q58JiOcyCl

```text
精致16-bit像素艺术，16:9区域环境背景，俯视角Roguelike可平铺场景基调。回声回廊：重复自身的拱门与廊道，墙面残像，雾状波纹，熄灭的壁灯，脚步回声错位感；冷蓝灰为主，深阴影。像素簇清晰，1280x720可读。不出现人物、不出现文字、字母、水印、emoji。
```

### `biome_tidal_caverns` — 潮鸣石窟

- 类别：biomes；类型：background；用途：区域背景/转场插画；钟乳石、暗河反光、萤光水母
- 源图：`assets/art/biomes/biome_tidal_caverns.png`；运行时：`assets/art/runtime/biomes/biome_tidal_caverns.png`
- 生成 URL：https://aka.doubaocdn.com/s/Guia2bz0uF

```text
精致16-bit像素艺术，16:9区域环境背景，俯视角Roguelike可平铺场景基调。潮鸣石窟：钟乳石，暗河反光，漂浮萤光水母，湿滑岩壁，滴水节奏；苔绿与暗青冷光。像素簇清晰，1280x720可读。不出现人物、不出现文字、字母、水印、emoji。
```

### `biome_spire_ruins` — 渊顶废墟

- 类别：biomes；类型：background；用途：深层区域背景/转场插画；倾倒高塔、巨链、破裂望星窗、下沉石阶
- 源图：`assets/art/biomes/biome_spire_ruins.png`；运行时：`assets/art/runtime/biomes/biome_spire_ruins.png`
- 生成 URL：https://aka.doubaocdn.com/s/Ve84nX3tB6

```text
精致16-bit像素艺术，16:9区域环境背景，俯视角Roguelike可平铺场景基调。渊顶废墟：倾倒高塔，巨大锁链，破裂望星窗，下沉石阶，深渊自下而上的压迫感；深蓝黑为主，零星余辉橙点。像素簇清晰，1280x720可读。不出现人物、不出现文字、字母、水印、emoji。
```

## 增量批次收集（6 转职英雄 + 7 普通怪）

- 说明：此 13 张图由上一阶段 SeedDream 5.0 Pro 会话生成并返回 CDN 链接，现已统一下载落盘并生成 `512x512` 运行时衍生图；余下 7 只普通怪、图标与 Boss 特效待补图。

| Key | ID | 类别 | 源文件 | 运行时文件 | 生成 URL |
| --- | --- | --- | --- | --- | --- |
| `adv_paladin` | `adv_paladin` | heroes | `assets/art/heroes/advanced/adv_paladin.png` | `assets/art/runtime/heroes/advanced/adv_paladin.png` | https://aka.doubaocdn.com/s/ipZWCGkVbP |
| `adv_berserker` | `adv_berserker` | heroes | `assets/art/heroes/advanced/adv_berserker.png` | `assets/art/runtime/heroes/advanced/adv_berserker.png` | https://aka.doubaocdn.com/s/j07ImEUwHY |
| `adv_windwalker` | `adv_windwalker` | heroes | `assets/art/heroes/advanced/adv_windwalker.png` | `assets/art/runtime/heroes/advanced/adv_windwalker.png` | https://aka.doubaocdn.com/s/7bbG4XAtFs |
| `adv_starfall` | `adv_starfall` | heroes | `assets/art/heroes/advanced/adv_starfall.png` | `assets/art/runtime/heroes/advanced/adv_starfall.png` | https://aka.doubaocdn.com/s/OEzJ4T56ST |
| `adv_lunar_priest` | `adv_lunar_priest` | heroes | `assets/art/heroes/advanced/adv_lunar_priest.png` | `assets/art/runtime/heroes/advanced/adv_lunar_priest.png` | https://aka.doubaocdn.com/s/BX74zkFQfe |
| `adv_abyssal_warlock` | `adv_abyssal_warlock` | heroes | `assets/art/heroes/advanced/adv_abyssal_warlock.png` | `assets/art/runtime/heroes/advanced/adv_abyssal_warlock.png` | https://aka.doubaocdn.com/s/I6xmdM0vpc |
| `enemy_skeleton_swordsman` | `enemy_skeleton_swordsman` | enemies | `assets/art/enemies/enemy_skeleton_swordsman.png` | `assets/art/runtime/enemies/enemy_skeleton_swordsman.png` | https://aka.doubaocdn.com/s/Q6CnwVbqe5 |
| `enemy_putrid_archer` | `enemy_putrid_archer` | enemies | `assets/art/enemies/enemy_putrid_archer.png` | `assets/art/runtime/enemies/enemy_putrid_archer.png` | https://aka.doubaocdn.com/s/GwM96gF9ht |
| `enemy_bone_shieldguard` | `enemy_bone_shieldguard` | enemies | `assets/art/enemies/enemy_bone_shieldguard.png` | `assets/art/runtime/enemies/enemy_bone_shieldguard.png` | https://aka.doubaocdn.com/s/AnoviVmxYI |
| `enemy_charger_brute` | `enemy_charger_brute` | enemies | `assets/art/enemies/enemy_charger_brute.png` | `assets/art/runtime/enemies/enemy_charger_brute.png` | https://aka.doubaocdn.com/s/XX34Q4gB5o |
| `enemy_burst_spore_bug` | `enemy_burst_spore_bug` | enemies | `assets/art/enemies/enemy_burst_spore_bug.png` | `assets/art/runtime/enemies/enemy_burst_spore_bug.png` | https://aka.doubaocdn.com/s/e0JITzJUBm |
| `enemy_proliferate_slime` | `enemy_proliferate_slime` | enemies | `assets/art/enemies/enemy_proliferate_slime.png` | `assets/art/runtime/enemies/enemy_proliferate_slime.png` | https://aka.doubaocdn.com/s/5Pu1hlUvZr |
| `enemy_priest_healer` | `enemy_priest_healer` | enemies | `assets/art/enemies/enemy_priest_healer.png` | `assets/art/runtime/enemies/enemy_priest_healer.png` | https://aka.doubaocdn.com/s/tVLTQx1nVt |

### `adv_paladin` — 圣誓骑士

- 类别：heroes；类型：portrait；用途：剑卫进阶（余辉/光明）选人/转职/营地肖像
- 源图：`assets/art/heroes/advanced/adv_paladin.png`；运行时：`assets/art/runtime/heroes/advanced/adv_paladin.png`
- 生成 URL：https://aka.doubaocdn.com/s/ipZWCGkVbP

```text
精致16-bit像素艺术，单人半身立绘，方形构图，纯暗蓝灰背景。圣誓骑士Oathwarden Paladin（由剑卫进阶，余辉/光明方向）：宽肩老兵，磨损蓝灰钢板甲升级为规整守誓板甲，肩甲与衣缘镶骨白色誓约饰边，筝形盾牌带一枚余辉暖橙誓约徽记，右手持带圣光包边的战锤，披褪色骨白披风；沉稳直立，骨白冷光边。装备轮廓清晰可映射俯视角。居中单人，无其他人物，不出现文字、字母、水印、emoji。
```

### `adv_berserker` — 荒血战狂

- 类别：heroes；类型：portrait；用途：剑卫进阶（侵蚀边缘）选人/转职/营地肖像
- 源图：`assets/art/heroes/advanced/adv_berserker.png`；运行时：`assets/art/runtime/heroes/advanced/adv_berserker.png`
- 生成 URL：https://aka.doubaocdn.com/s/j07ImEUwHY

```text
精致16-bit像素艺术，单人半身立绘，方形构图，纯暗背景。荒血战狂War-Blood Berserker（由剑卫进阶，侵蚀边缘）：壮硕旧甲武士，板甲开裂外露伤痕，锈红战痕沿甲面蔓延，暗紫灰侵蚀纹路沿甲缝与袖口爬上颈侧，双手各持一把崩口重斧，姿态前倾蓄势；战意狂烈但仍守轮廓。主色冷钢、锈骨、锈红，暗紫纹为侵蚀标记。装备轮廓清晰可映射俯视角。居中单人，无其他人物，不出现文字、字母、水印、emoji。
```

### `adv_windwalker` — 风行者

- 类别：heroes；类型：portrait；用途：游猎进阶（余辉/协作）选人/转职/营地肖像
- 源图：`assets/art/heroes/advanced/adv_windwalker.png`；运行时：`assets/art/runtime/heroes/advanced/adv_windwalker.png`
- 生成 URL：https://aka.doubaocdn.com/s/7bbG4XAtFs

```text
精致16-bit像素艺术，单人半身立绘，方形构图，纯暗蓝灰背景。风行者Windstrider（由游猎进阶，余辉/协作方向）：瘦削矫捷斥候，苔绿兜帽斗篷改轻薄乘风款式，冷色皮甲，双手各握短刃、背斜反曲弓，箭袋满插羽箭，颈间飘窄围巾；身形轻快，眼神警觉，苔绿与冷灰主调。装备轮廓清晰可映射俯视角。居中单人，无其他人物，不出现文字、字母、水印、emoji。
```

### `adv_starfall` — 陨星弓手

- 类别：heroes；类型：portrait；用途：游猎进阶（余辉/执念）选人/转职/营地肖像
- 源图：`assets/art/heroes/advanced/adv_starfall.png`；运行时：`assets/art/runtime/heroes/advanced/adv_starfall.png`
- 生成 URL：https://aka.doubaocdn.com/s/OEzJ4T56ST

```text
精致16-bit像素艺术，单人半身立绘，方形构图，深蓝夜空暗背景。陨星弓手Starfall Archer（由游猎进阶，余辉/执念方向）：兜帽弓手，夜蓝斗篷缀星点苔绿内衬，长弓雕旧林羽毛纹样，箭袋中插刻名羽箭，弓弦处一点旧林鸟鸣般的冷星微光；凝视远方，冷蓝灰与苔绿，零星暖橙火星。装备轮廓清晰可映射俯视角。居中单人，无其他人物，不出现文字、字母、水印、emoji。
```

### `adv_lunar_priest` — 月轮祭司

- 类别：heroes；类型：portrait；用途：符法师进阶（余辉/慈悲）选人/转职/营地肖像
- 源图：`assets/art/heroes/advanced/adv_lunar_priest.png`；运行时：`assets/art/runtime/heroes/advanced/adv_lunar_priest.png`
- 生成 URL：https://aka.doubaocdn.com/s/BX74zkFQfe

```text
精致16-bit像素艺术，单人半身立绘，方形构图，纯暗背景带淡月雾。月轮祭司Lunar Priest（由符法师进阶，余辉/慈悲方向）：纤瘦祭司，苍白蓝灰长袍配苔绿与骨白镶边，头戴素月环冠，手持悬月光灯笼的法杖，垂坠残页袋改为草药串；神情柔和安宁，苍白与苔绿主调，灯笼一点暖白月光。装备轮廓清晰可映射俯视角。居中单人，无其他人物，不出现文字、字母、水印、emoji。
```

### `adv_abyssal_warlock` — 渊触术士

- 类别：heroes；类型：portrait；用途：符法师进阶（深渊/风险）选人/转职/营地肖像
- 源图：`assets/art/heroes/advanced/adv_abyssal_warlock.png`；运行时：`assets/art/runtime/heroes/advanced/adv_abyssal_warlock.png`
- 生成 URL：https://aka.doubaocdn.com/s/I6xmdM0vpc

```text
精致16-bit像素艺术，单人半身立绘，方形构图，纯暗背景。渊触术士Abyssal Warlock（由符法师进阶，深渊/风险方向）：纤长术士，深蓝灰长袍布满暗紫灰侵蚀纹路，袖口与指尖影子形状与本体不符，一手持蚀变黑书，另一手渗出暗紫影蚀触须；危险冷静，冷蓝灰压暗，暗紫为主侵蚀标记，胸口一点将熄余辉橙。装备轮廓清晰可映射俯视角。居中单人，无其他人物，不出现文字、字母、水印、emoji。
```

### `enemy_skeleton_swordsman` — 骷髅刀兵

- 类别：enemies；类型：portrait；用途：普通怪独立立绘（图鉴/预告/UI头像）
- 源图：`assets/art/enemies/enemy_skeleton_swordsman.png`；运行时：`assets/art/runtime/enemies/enemy_skeleton_swordsman.png`
- 生成 URL：https://aka.doubaocdn.com/s/Q6CnwVbqe5

```text
精致16-bit像素艺术，单个怪物角色立绘，方形构图，湿暗墓园背景。骷髅刀兵Skeletal Swordsman：老旧骸骨士兵，碎裂旧甲片歪斜挂在肋骨上，褪色破布残片垂落，手中崩口短剑，骨面带湿青苔与锈迹；空洞眼窝一点冷蓝灰微光。主色锈骨、冷蓝灰、苔绿。居中单个怪物，无其他人物，不出现文字、字母、水印、emoji。
```

### `enemy_putrid_archer` — 腐骨弓手

- 类别：enemies；类型：portrait；用途：普通怪独立立绘（图鉴/预告/UI头像）
- 源图：`assets/art/enemies/enemy_putrid_archer.png`；运行时：`assets/art/runtime/enemies/enemy_putrid_archer.png`
- 生成 URL：https://aka.doubaocdn.com/s/GwM96gF9ht

```text
精致16-bit像素艺术，单个怪物角色立绘，方形构图，湿暗墓园背景。腐骨弓手Putrid Archer：枯瘦骸骨弓手，破兜帽，手持旧木反曲弓，箭袋里箭杆刻着旧名，骨指细长，姿态后移戒备；锈骨、冷蓝灰、苔绿调，眼窝冷灰微光。居中单个怪物，无其他人物，不出现文字、字母、水印、emoji。
```

### `enemy_bone_shieldguard` — 骨盾盾卫

- 类别：enemies；类型：portrait；用途：普通怪独立立绘（图鉴/预告/UI头像）
- 源图：`assets/art/enemies/enemy_bone_shieldguard.png`；运行时：`assets/art/runtime/enemies/enemy_bone_shieldguard.png`
- 生成 URL：https://aka.doubaocdn.com/s/AnoviVmxYI

```text
精致16-bit像素艺术，单个怪物角色立绘，方形构图，湿暗石墙背景。骨盾盾卫Bone Shield Guard：高大骸骨盾卫，正面举一面开裂的旧骨木巨盾，盾面裂痕交错，旧盔凹陷，窄持短刀；骨架粗壮，锈骨与冷钢灰调，盾面一点锈红旧徽记。居中单个怪物，无其他人物，不出现文字、字母、水印、emoji。
```

### `enemy_charger_brute` — 冲锋獠兽

- 类别：enemies；类型：portrait；用途：普通怪独立立绘（图鉴/预告/UI头像）
- 源图：`assets/art/enemies/enemy_charger_brute.png`；运行时：`assets/art/runtime/enemies/enemy_charger_brute.png`
- 生成 URL：https://aka.doubaocdn.com/s/XX34Q4gB5o

```text
精致16-bit像素艺术，单个怪物角色立绘，方形构图，荒野暗背景。冲锋獠兽Charger Brute：低伏蓄势的笨重兽形怪，厚皮下垂，肩背生短角，颈侧残留断缰绳与旧猎道绳结，四肢粗短有力，正面冲撞姿态；苔绿暗褐与锈骨调，眼神凶野。轮廓低伏宽大，可映射俯视角单位。居中单个怪物，无其他人物，不出现文字、字母、水印、emoji。
```

### `enemy_burst_spore_bug` — 裂爆孢子虫

- 类别：enemies；类型：portrait；用途：普通怪独立立绘（图鉴/预告/UI头像）
- 源图：`assets/art/enemies/enemy_burst_spore_bug.png`；运行时：`assets/art/runtime/enemies/enemy_burst_spore_bug.png`
- 生成 URL：https://aka.doubaocdn.com/s/e0JITzJUBm

```text
精致16-bit像素艺术，单个怪物角色立绘，方形构图，苔绿暗洞背景。裂爆孢子虫Burst Spore Bug：圆鼓肿胀的甲壳小虫，壳缝鼓出苔绿孢子囊，囊内透出零星余辉橙孢子光点，六条短肢收拢，腹部鼓胀即将爆裂；苔绿、暗褐、一点橙光。居中单个怪物，无其他人物，不出现文字、字母、水印、emoji。
```

### `enemy_proliferate_slime` — 增殖泥

- 类别：enemies；类型：portrait；用途：普通怪独立立绘（图鉴/预告/UI头像）
- 源图：`assets/art/enemies/enemy_proliferate_slime.png`；运行时：`assets/art/runtime/enemies/enemy_proliferate_slime.png`
- 生成 URL：https://aka.doubaocdn.com/s/5Pu1hlUvZr

```text
精致16-bit像素艺术，单个怪物角色立绘，方形构图，黑水暗背景。增殖泥Proliferate Slime：无定形半透明胶状泥怪，蠕动滴落，泥体内部浮出半张模糊人脸轮廓，周围溅出小泥滴；暗青蓝与苔绿半透明调，潮湿冷光。居中单个怪物，无其他人物，不出现文字、字母、水印、emoji。
```

### `enemy_priest_healer` — 祷愈祭司

- 类别：enemies；类型：portrait；用途：普通怪独立立绘（图鉴/预告/UI头像）
- 源图：`assets/art/enemies/enemy_priest_healer.png`；运行时：`assets/art/runtime/enemies/enemy_priest_healer.png`
- 生成 URL：https://aka.doubaocdn.com/s/tVLTQx1nVt

```text
精致16-bit像素艺术，单个怪物角色立绘，方形构图，旧祭坛暗背景。祷愈祭司Hailing Priest：裹破旧祭袍的瘦小身影，戴裂纹祈祷面具，双手捧一圈苔绿柔光治疗光环，木杖顶端悬环；自身脆弱，袍色苔绿与骨白旧布，光环柔和苔绿。居中单个怪物，无其他人物，不出现文字、字母、水印、emoji。
```
