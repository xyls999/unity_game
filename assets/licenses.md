# 素材来源与许可证清单 — Echoes of the Deep（沉渊回响）

> 所有运行时静态资源均为本地路径（`assets/` 与 `apps/client/public/` 内），不依赖任何会过期的远程 CDN。
> 定制美术由 `image_gen`（模型 `seedream_5.0_pro`）生成并本地归档；音效与背景音乐均为算法离线程序化合成；基底素材与 3D 模型均为合法开源授权包。
> 本清单覆盖 2D 像素与 3D/2.5D 双管线全部静态资产，与 `assets/manifest.json` 及各子目录授权文件一一对应。

---

## 1. 定制生成与内部美术资产（29 张图档）

| 类别 | 数量 | 本地路径 | 授权类型 | 说明 |
| --- | --- | --- | --- | --- |
| 场景主视觉 / 营地 | 2 | `assets/art/`（源）、`assets/art/runtime/` | 原创项目资产（无第三方许可） | 主菜单、营地休息背景 |
| 基础英雄肖像 | 3 | `assets/art/heroes/` | 原创项目资产（无第三方许可） | `hero_warrior` / `hero_ranger` / `hero_mage` |
| 深渊代理肖像 | 1 | `assets/art/commanders/` | 原创项目资产（无第三方许可） | `commander_vicar` |
| 守关 Boss 肖像 | 4 | `assets/art/bosses/` | 原创项目资产（无第三方许可） | `boss_dark_fairy` / `boss_abyssal_colossus` / `boss_king_of_bones` / `boss_echo_matriarch` |
| 生物群系背景 | 6 | `assets/art/biomes/` | 原创项目资产（无第三方许可） | 对应 6 大生物群系 |
| 进阶职业肖像 | 6 | `assets/art/heroes/advanced/` | 原创项目资产（无第三方许可） | 圣誓骑士、荒血战狂、风行者、陨星弓手、月轮祭司、渊触术士 |
| 怪物原画参考 | 7 | `assets/art/enemies/` | 原创项目资产（无第三方许可） | 骷髅剑士、恶臭射手、骨甲卫士、蛮冲巨兽、爆鸣孢子虫、增生软泥、祭司治疗者 |

- **留档与审计**：生成返回 URL、提示词与文件对应关系留档于 `art/generation-log.md`。
- **派生图规范**：运行时派生图经 LANCZOS 高质量缩放：背景 1280×720，肖像 512×512；高分辨率源图完整保留在 `assets/art/`。
- **模型渲染肖像**：`apps/client/public/portraits/` 中 15 个职业与 Boss 的 WebP 头像由内部 3D 模型直接打光渲染生成。

---

## 2. CC0 基底 2D 素材（公有领域专用标号 / 允许商业与修改）

### 2.1 0x72 DungeonTileset II v1.7
- **作者**：0x72 (Robert)
- **官方来源**：https://0x72.itch.io/dungeontileset-ii
- **许可证**：**Creative Commons Zero v1.0 Universal (CC0 1.0)** — https://creativecommons.org/publicdomain/zero/1.0/
- **本地路径**：
  - 瓦片图集：`assets/tiles/0x72_dungeontileset-ii/`（地面 16×16、低墙 16×16、高墙 16×32，附完整 README 与 `tile_list_v1.7`，许可证见 `CC0.txt`）
  - 角色 / 武器 / 道具帧：`assets/sprites/0x72_dungeontileset-ii/`（整表 1 张 + 拆分帧 370 张）
- **用途**：2D 俯视角地牢瓦片、角色行走帧、武器图标、门/宝箱/生命值 UI。

### 2.2 Kenney Tiny Dungeon 1.0
- **作者**：Kenney（www.kenney.nl）
- **官方来源**：https://kenney.nl/assets/tiny-dungeon
- **许可证**：**Creative Commons Zero v1.0 Universal (CC0 1.0)** — 包内 `License.txt`
- **本地路径**：`assets/tiles/kenney_tiny-dungeon/`（132 张单块 16×16 瓦片、打包图集 `tilemap_packed.png`、Tiled 示例地图）
- **用途**：地牢装饰与环境瓦片备用补充。

### 2.3 Kenney UI Pack 2.0
- **作者**：Kenney（www.kenney.nl）
- **官方来源**：https://kenney.nl/assets/ui-pack
- **许可证**：**Creative Commons Zero v1.0 Universal (CC0 1.0)** — 包内 `License.txt`
- **本地路径**：
  - UI 图像：`assets/ui/kenney_ui-pack/png/`（868 张，含 Blue/Grey/Red/Green/Yellow 多风格 Default 与 Double 规格）
  - 像素字体：`assets/ui/kenney_ui-pack/font/`（`Kenney Future.ttf`、`Kenney Future Narrow.ttf`）
- **用途**：操作面板边框、按钮切图与像素文本呈现。

### 2.4 Kenney Particle Pack
- **作者**：Kenney（www.kenney.nl）
- **官方来源**：https://kenney.nl/assets/particle-pack
- **许可证**：**Creative Commons Zero v1.0 Universal (CC0 1.0)** — 包内 `KENNEY-LICENSE.txt`
- **本地路径**：`apps/client/public/vfx/kenney/`（`light_01.webp`, `smoke_02.webp`, `spark_01.webp`）
- **用途**：3D 模式光晕、烟尘与电光粒子材质。

---

## 3. CC0 3D 角色与环境资产（公有领域）

### 3.1 KayKit Character Packs & Bits
- **作者**：Kay Lousberg（www.kaylousberg.com）
- **许可证**：**Creative Commons Zero v1.0 Universal (CC0 1.0)** — 随包分发授权文件
- **包含资产**：
  - **Adventurers 1.0**：`Knight.glb`, `Barbarian.glb`, `Mage.glb`, `Rogue_Hooded.glb`（授权见 `apps/client/public/models/Adventurers-LICENSE.txt`）
  - **Skeletons 1.0**：`Skeleton_Warrior.glb`, `Skeleton_Mage.glb`, `Skeleton_Rogue.glb`, `Skeleton_Minion.glb`（授权见 `apps/client/public/models/Skeletons-LICENSE.txt`）
  - **Halloween Bits 1.0**：`arch_gate`, `grave_A`, `post_lantern`, `shrine_candles`, `tree_dead_medium`（授权见 `apps/client/public/models/necropolis/LICENSE.txt`）
- **用途**：基础英雄与骷髅怪 3D 模型骨架，沉溺墓园场景装饰物件。

### 3.2 Poly Haven PBR 扫描模型与材质
- **平台来源**：Poly Haven（https://polyhaven.com/license）
- **许可证**：**Creative Commons Zero v1.0 Universal (CC0 1.0)**
- **包含资产**：
  - 3D 扫描网格：`gothic_statue`, `rock_moss_set_01`, `dead_tree_trunk_02`, `stone_fire_pit`, `large_iron_gate`, `barrel_stove`, `coast_rocks_02`, `moon_rock_03`, `tree_stump_01`（位于 `apps/client/public/models/scans/`）
  - PBR 地形材质（Diffuse, nor_gl, arm 1k）：`monastery_stone_floor`, `forest_floor`, `mixed_stone_tiles`, `seaworn_stone_tiles`, `volcanic_rock_tiles`（位于 `apps/client/public/models/terrain/`）
  - HDR 天空球：`kloppenheim_06_puresky.hdr`
  - 抓取与校验脚本：`scripts/fetch-act-one-art.py`
- **用途**：2.5D 高质感石砖地面、法线贴图、环境遮蔽与 3D 高斯装饰源点云（见 `bake-ossuary-splats.py`）。

---

## 4. CC-BY 4.0 第三方素材（署名许可 — 发行必须保留声明）

### 4.1 Particle FX 1.2 Free（RagnaPixel Studio）
- **作者**：Raphael Hatencia（@RaphaelHatencia），RagnaPixel Studio
- **官方来源**：https://ragnapixel.itch.io/
- **许可证**：**Creative Commons Attribution 4.0 International (CC BY 4.0)** — https://creativecommons.org/licenses/by/4.0/
- **本地路径**：`assets/vfx/ragnapixel_particle_fx/spritesheets/`
- **切分运行时路径**：`apps/client/public/vfx/pixel/`（由 `scripts/slice-open-vfx.py` 自动化切帧提取火花、电弧、火焰与溅射动画）
- **署名要求**：
  > "Particle FX 1.2 Free" by Raphael Hatencia / RagnaPixel Studio, used under CC BY 4.0.

### 4.2 3D 角色、装备与掉落物（vinish.dev）
- **作者**：vinish.dev
- **官方来源**：https://vinish.dev/free-3d-models/
- **许可证**：**Creative Commons Attribution 4.0 International (CC BY 4.0)** — https://creativecommons.org/licenses/by/4.0/
- **本地路径**：`apps/client/public/models/knights/`, `apps/client/public/models/loot/`
- **详细清单与改编声明**：见 `apps/client/public/models/MODEL-CREDITS.md`。项目对网格执行了减面简化、着色调色、战斗姿势及骨骼装配优化。
- **包含资产**（共 33 个）：
  - 角色/怪物：`archmage`, `bat-winged-fiend`, `cave-troll`, `crystal-seer`, `demon-warlord`, `frost-mage`, `ghost-lady`, `goblin-shaman`, `hooded-spectre`, `knight-commander`, `kunoichi`, `lava-demon`, `ninja`, `plate-armour-knight`, `ronin`, `samurai-archer`, `samurai-general`, `samurai-warrior`, `shadow-demon`, `shadow-ninja`, `shadow-warlock`, `skeleton-archer`, `skeleton-king`, `skeleton-knight`, `skeleton-mage`, `skeleton-warrior`, `storm-sorcerer`.
  - 掉落与宝物：`elixir-vial`, `gem-set`, `gold-coin-pile`, `health-potion`, `longsword`, `treasure-chest`.
- **署名要求**：
  > 3D Models by vinish.dev (https://vinish.dev/free-3d-models/), used under CC BY 4.0.

### 4.3 Animated Fox 示例模型（Khronos Group）
- **来源**：Khronos glTF Sample Models
- **本地路径**：`apps/client/public/models/beasts/fox.glb`，详见 `Fox-CREDITS.md`
- **双重授权声明**：
  - 基础模型：PixelMannen（CC0 1.0 Universal）
  - 骨骼装配与动画：tomkranis（CC BY 4.0）
  - glTF 转换：@AsoboStudio 与 @scurest（CC BY 4.0）

---

## 5. 宽松开源许可证素材（ISC & SIL OFL）

### 5.1 Lucide 图标集
- **版权方**：Lucide Contributors
- **许可证**：**ISC License** — 见 `apps/client/public/ui/glyphs/LUCIDE-LICENSE.txt`
- **本地路径**：`apps/client/public/ui/glyphs/`（`swords.svg`, `target.svg`, `sparkles.svg`, `flame.svg`, `moon.svg`, `ghost.svg`）
- **用途**：复古 UI 图标、按钮标志与菜单辅助图形。

### 5.2 思源黑体 / 思源宋体（Google & Adobe）
- **字体文件**：`NotoSansSC-VF.ttf`, `NotoSerifSC-VF.ttf`（位于 `apps/client/public/assets/fonts/`）
- **许可证**：**SIL Open Font License 1.1 (OFL-1.1)**
- **用途**：离线打包的跨平台中文字体呈现，避免系统字体不一致。

---

## 6. 原创程序化生成资产（100% 原创代码合成，零采样复用）

| 资产类型 | 数量 / 规格 | 生成源文件 | 说明 |
| --- | --- | --- | --- |
| 阶段关卡 BGM | 5 首（Crypt, Mire, Briar, Forge, Crown） | `scripts/score-retro-stages.py` | 纯 Python/NumPy 合成高燃复古 Chiptune，OGG 压缩 |
| 首领战与主界面 OST | 10 首独立 Boss 与场景原声 | `scripts/score-all-unique-ost.py` | 独立全音阶编排算法，零音频采样复用 |
| 原生音效 SFX | 28 条（攻击、击中、暴击、格挡、弹道、升级等） | `art/audio/generate_audio.py` | 16-bit PCM 单声道 WAV + OGG，详见 `audio-bible.md` |
| 特效与敌人帧 | 骨王、始源骨帝、软泥怪、新月斩光波 | `scripts/build-bone-emperor.py`, `build-slash-wave.py` 等 | 像素矩阵绘制脚本直接生成 RGBA PNG 序列帧 |
| 高斯场景数据 | 51,000 点椭球核点云 | `scripts/bake-ossuary-splats.py` | 基于 Poly Haven CC0 扫描模型表面面积采样生成 |

---

## 7. 许可合规核验与发行准则

1. **商业发布署名保障**：
   - 本项目在 `README.md`、`apps/client/public/models/MODEL-CREDITS.md`、`assets/licenses.md` 建立了完整的三层合规署名链。
   - 客户端在图鉴卷宗（Codex / Bestiary）及关于说明中提供了致谢与署名清单，确保满足 CC-BY 4.0 的公众可见署名准则。
2. **零侵权与零外链保证**：
   - 全部音画资源 100% 本地化打包，无外链拉取风险，断网环境下依然具备完整试玩功能。
   - 无任何未获授权的闭源游戏提取物（No rips / No leaked assets）。
