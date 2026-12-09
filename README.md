# 沉渊回响 · Echoes of the Deep

暗蓝深雾与暖橙篝火交织的双人合作 / 单人无限俯视角动作 Roguelike（Three.js 2.5D 客户端 + Colyseus 0.16 权威服务器）。本目录是独立的网页项目，不需要 Unity 或 Unreal Editor。

本版给剑卫和圣誓骑士加入绑定前臂的铆接纹章盾，重做甲胄粗糙度、骨材风化表现和冷色轮廓光。模型配件加载失败不再拖垮角色；切出窗口会清除移动键状态，长按空格不会反复切换暂停。

### 高斯王庭 · 15 个职业绝技
大厅左侧的「王庭试招」可直接选择六个基础职业或九个进阶，进场按 **R**，不用先打四波解锁。[大招实机图集](art/verification/nova/ultimate-gallery.webp) · [高斯开关对照](art/verification/nova/gaussian-ab.mp4) · [本轮验证与技能表](art/verification/nova/REPORT.md)。保留 Three.js + Colyseus，Spark 只绘制大厅和王庭后景的 3D 高斯装饰；`splats=0` 可切网格，`lite=1` 还会关闭 GTAO/SMAA。

### 墓庭骨王战 · 可操作演示
启动后点 [直达骨王战](http://127.0.0.1:5173/?autoMode=solo&autoReady=1&demo=1) 或大厅的「试玩 · 万骨王庭」。演示从第 5 波开始，使用调整过的骨王生命与攻击；普通模式仍沿用原数值。

- 站在红色直线外可以躲过骨矛。剑卫也可以在命中前 **0.4 秒**按 **E** 迎击：成功后骨矛中断，骨王有 **1.8 秒**破甲期，受到的伤害提升 **50%**。
- 按 **R** 释放「碎冠·七曜镇狱」。七柄剑依次落地，熔金裂纹标记持续伤害区域。见 [浏览器实机截图](art/verification/crownfall.png) 和 [预警 → 迎击 → 绝技实机录像](art/verification/crown-parry.mp4)。
- 地面使用 Poly Haven 的 [Cobblestone Floor 04](https://polyhaven.com/a/cobblestone_floor_04)（[CC0](https://polyhaven.com/license)），本地打包颜色、OpenGL 法线、AO/粗糙度纹理；使用环境反射照亮石面与金属。引擎是 Three.js，不是虚幻引擎。

### 2.5D 可玩样板
六名基础英雄、九个进阶职业。大厅预览与战斗共用 GLB，职业头像由同一套模型渲染。骨王有独立的王冠、披风和权杖，采用分关节驱动。场景混用实拍石材、HDR 环境光、动态阴影和 GTAO；低性能设备可在网址追加 `lite=1` 参数关闭 GTAO。

启动后访问 [大厅](http://127.0.0.1:5173/) 或 [直接进入单人第一波](http://127.0.0.1:5173/?autoMode=solo&autoReady=1)。实机截图：[大厅](art/verification/menu-2.5d.png) · [单人战斗](art/verification/combat-2.5d.png) · [双人客户端 A](art/verification/duo-1.png) / [客户端 B](art/verification/duo-2.png)。

## 快速启动

### 一键启动（Windows）
双击或终端运行：
- `start-game.bat` 或 `powershell -ExecutionPolicy Bypass -File start-game.ps1`

脚本会自动编译 `@echoes/shared` 与 `@echoes/server`，并行启动：
- **权威游戏服务端**：`ws://0.0.0.0:2567`（健康检查 `GET /health`，房间查询 `GET /api/rooms/:code`）
- **Vite 客户端**：`http://0.0.0.0:5173`

### 手动分步命令
建议使用 Node.js 24 LTS（网络测试使用 Node 的 `--test-force-exit`）。
```powershell
npm ci
npm run build:server
npm run start:server   # 终端 1：权威服务器
npm run dev:client     # 终端 2：前端开发服务器 (0.0.0.0:5173)
```

生产构建：`npm run build`

## 局域网双人联机（Duo Co-op）
1. 房主运行 `start-game.ps1`，查看终端输出的局域网 IP（如 `http://192.168.1.25:5173`）。
2. 房主点击 **「创建双人合作房间」**，将屏幕右侧显示的 **6 位大写房间码** 告知同伴。
3. 同伴在同局域网浏览器打开 `http://<房主局域网IP>:5173`，输入 6 位房间码并点击 **「加入房间」**。
4. 两位玩家分别选择初始英雄并点击 **「准备就绪」** 即可开战。
   - 双人协作规则：同屏共享经验值、独立结算击杀与金币、波次奖励平分、波次刷怪数量 1.8×、怪物生命 1.5×；倒地队友可在过波进入营地时消耗共享复活点（初始 3 次）半血苏醒。

## 操作说明
- **移动**：`W / A / S / D` 或 `方向键`
- **普攻**：鼠标左键点击战场，朝光标方向攻击一次；不再自动索敌，不支持按住连发。
- **主动技能**：`1 / Q`（技能一）、`2 / E`（技能二）
- **职业绝技**：`3 / R`；主动道具排在其后的技能槽，也可点击底部技能栏。
- **暂停 / 恢复**：`Space` 或右上角「暂停」按钮

## 核心玩法特性
- **无限波次 & 6 大生物群系轮换**：每 5 波轮换地牢群系（沉溺墓园、荆棘荒野、白骨熔炉、回响长廊、低语林地、深渊之门）。
- **每 5 波 Boss 战**：上一波结束进入休息营地时预先提示 Boss 名称与立绘；Boss 拥有多阶段行为与地面红圈/直线预警。
- **6 位初始英雄与 9 大二转进阶**：
  - 铸刃守卫 → 圣誓骑士 / 荒血战狂
  - 暮林游侠 → 风行者 / 陨星弓手
  - 星灰秘术师 → 月轮祭司 / 渊触术士
  - 御灵道士 → 青箓真君；残月刺客 → 夜行判官；赤焰刀客 → 焚天刀侯
  - 达到英雄 Lv.5 且通过第 4 波后，可在营地「二转进阶」中花费金币转职（受誓约碑折扣）。
- **25 秒营地休息与 6 座永久建筑**：主动道具（限购 1 件）、被动遗物、属性锻造（`50 + 15 × 层数` 递增）、6 座跨局保留在浏览器 `localStorage` 的营地建筑。
- **30 秒断线重连**：意外断线后保留英雄槽位、位置与装备 30 秒。

## 测试与校验
```powershell
npm test
```
覆盖房间与角色校验（含拒绝指挥官/3人模式）、权威移动、输入防刷与过期拒绝、暂停同步、30s 重连、战斗/掉落/升级三选一/商店公式、双人共享经验与缩放、Wave 5 Boss、迎击破甲与全灭结算。浏览器验证步骤见 [试玩验收记录](art/verification/REPORT.md)。

## 美术与音效许可
- 高斯装饰由 Poly Haven 的 CC0 网格扫描转换：[Gothic Statue](https://polyhaven.com/a/gothic_statue)、[Rock Moss Set 01](https://polyhaven.com/a/rock_moss_set_01)、[Dead Tree Trunk 02](https://polyhaven.com/a/dead_tree_trunk_02)。转换脚本：`scripts/bake-ossuary-splats.py`。
- 新版人物、骷髅和掉落物等模型：vinish.dev，CC BY 4.0。逐项署名及改动见 [MODEL-CREDITS.md](apps/client/public/models/MODEL-CREDITS.md)。
- 3D 角色与墓园道具由 Kay Lousberg 制作，来自 KayKit [Adventurers](https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0)、[Skeletons](https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0)、[Halloween Bits](https://github.com/KayKit-Game-Assets/KayKit-Halloween-Bits-1.0)，CC0；原许可随 `apps/client/public/models/` 分发。HDR 天空、湿石、贴图和墓园扫描模型来自 Poly Haven（CC0）。当前新增头像为本地渲染模型，不是 SeedDream 出图。
- 原创角色/场景立绘与合成音效位于 `assets/art/` 与 `assets/audio/`（项目内部生成资产）。
- 像素地图与角色帧来自 `0x72 DungeonTileset II v1.7`、`Kenney UI Pack 2.0`、`Kenney Tiny Dungeon`、`RagnaPixel Particle FX`（均依据 `CC0-1.0` 使用并记录在 `assets/manifest.json`）。
- 中文字体使用随客户端本地打包的 `Noto Sans SC` / `Noto Serif SC`（SIL OFL 1.1）。
