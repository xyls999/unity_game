# 最终版本完整仓库代码讲解

本文档以当前 `main` 分支最终版本为准，说明 `Slash Slash` 的仓库结构、运行流程和各系统之间的代码协作。项目使用 Unity `2021.3.45f2`，核心类型是 2D 俯视角动作射击：玩家在随机地形中使用近战斩击和远程射击对抗多波敌人，拾取强化道具，最终击败 Dark Fairy Boss。

## 1. 仓库与资源结构

| 路径 | 内容 | 说明 |
| --- | --- | --- |
| `Assets/Scenes/00_Main.unity` | 主游戏场景 | 最终游戏入口，包含玩家、主 Canvas、敌人波次、Tilemap、GameManager、EnemyManager 等对象。 |
| `Assets/Scenes/01_MainMenu.unity` | 主菜单场景 | 负责开始游戏、菜单跳转和进入主关卡。 |
| `Assets/Scripts/` | C# 游戏逻辑 | 玩家、敌人、武器、UI、地形、掉落、分数、Boss、对象池等核心代码。 |
| `Assets/Scripts/Data/` | 数据类 | 例如 `BulletData.cs`，用于配置武器/子弹数据。 |
| `Assets/Scripts/Test/`、`Assets/Scripts/Learn/` | 测试/学习脚本 | 保留早期测试、Shader 学习或 UI 验证脚本，不是最终主流程核心。 |
| `Assets/Prefabs/` | prefab 资源 | 玩家、敌人、子弹、掉落物、特效、UI prefab。 |
| `Assets/Prefabs/Enemies/` | 敌人 prefab | `Archer`、`Wizard`、`Skeleton`、`SkeletonShieldGuard`、`DarkFairyBoss`、Boss 投射物等。 |
| `Assets/Prefabs/Drops/` | 掉落物 prefab | 回血、速度、伤害/范围强化、护盾四类掉落。 |
| `Assets/Resources/Enemies/DarkFairy/` | Boss 动画资源 | Dark Fairy 一阶段、二阶段、召唤物、施法、死亡等精灵序列。 |
| `Assets/ScriptableObjects/` | 配置资产 | 掉落物和玩法数据资产。 |
| `Packages/manifest.json` | Unity 依赖 | 包含 Tilemap、Cinemachine、UGUI、TextMeshPro、Unity Test Framework 和 Unity MCP。 |
| `ProjectSettings/` | Unity 项目设置 | 包含输入、构建场景、图层、Tag、质量设置等项目配置。 |

最终提交时不应提交 `Library/`、`Temp/`、`Logs/`、`obj/`、`.vs/`、`UserSettings/` 等 Unity 生成目录。

## 2. 游戏启动与主循环

游戏主循环由场景对象和管理器共同完成：

1. 从 `Assets/Scenes/01_MainMenu.unity` 进入游戏，或直接打开 `Assets/Scenes/00_Main.unity` 测试。
2. `Assets/Scripts/GameManager.cs` 在场景加载后绑定玩家、武器、UI 和当前子弹配置。
3. `Assets/Scripts/EnemyManager.cs` 控制第一波倒计时、敌人波次生成、波间暂停、Boss 波和胜利触发。
4. `Assets/Scripts/RoundTerrainManager.cs` 按波次生成或恢复地形，确保敌人和玩家处于可玩区域。
5. 玩家通过近战/远程击杀敌人，敌人死亡后注册分数并尝试掉落道具。
6. 达到最终波后生成 `DarkFairyBoss`，Boss 死亡后触发胜利流程。

主流程相关文件：

- `Assets/Scripts/MainMenu.cs`
- `Assets/Scripts/GameManager.cs`
- `Assets/Scripts/EnemyManager.cs`
- `Assets/Scripts/RoundTerrainManager.cs`
- `Assets/Scripts/UIManager.cs`
- `Assets/Scripts/ScoreManager.cs`

## 3. 玩家系统

玩家由多个职责较小的组件组成，而不是把所有行为写在一个脚本里：

| 文件 | 职责 |
| --- | --- |
| `Assets/Scripts/PlayerMovement.cs` | 玩家移动、翻滚或运动状态判断。 |
| `Assets/Scripts/PlayerHealth.cs` | 玩家血量、受伤、死亡和护盾交互。 |
| `Assets/Scripts/PlayerAttack.cs` | 玩家近战输入和攻击节奏。 |
| `Assets/Scripts/Slash.cs` | 近战斩击范围、伤害检测、强化范围和清除敌方子弹。 |
| `Assets/Scripts/PlayerWeaponSwitcher.cs` | 近战模式与远程模式切换。 |
| `Assets/Scripts/PlayerRangedWeapon.cs` | 鼠标瞄准、远程射击、对象池、三连发强化、射击反馈。 |
| `Assets/Scripts/PlayerDamageBoost.cs` | 伤害强化状态、持续时间和武器强化开关。 |
| `Assets/Scripts/PlayerShield.cs` | 护盾持续时间和护盾视觉。 |
| `Assets/Scripts/PlayerBoostVisual.cs` | 强化状态下的玩家光环效果。 |

玩家强化链路是最终版本的重点之一。`DropItem` 拾取伤害强化后，会触发 `PlayerDamageBoost.ApplyDamageBoost()`。该脚本一方面设置伤害倍率，另一方面通知远程武器和近战斩击进入强化状态。远程武器会从 1 发变为 3 发散射，近战斩击会扩大实际范围并配合视觉范围。

## 4. 武器、子弹与对象池

远程武器主流程在 `Assets/Scripts/PlayerRangedWeapon.cs`：

- `Update()` 读取输入并处理射击队列。
- `CanShootNow()` 检查冷却、翻滚、武器模式和依赖引用。
- `FireFromMouse()` 根据鼠标方向计算发射角度。
- `FireShot()` 创建或复用子弹对象。
- `ConfigureShot()` 设置子弹方向、速度、伤害、命中效果和是否绕过短时间无敌。
- `SetDamageBoostActive()` 控制强化三连发。

对象池由 `Assets/Scripts/ObjectPool.cs` 提供。子弹、命中特效、伤害数字等高频对象尽量复用，减少运行时 GC 和卡顿。旧武器系统保留在 `Assets/Scripts/Weapon.cs`，其中包含传统子弹、激光、炸弹和部分历史武器逻辑，最终主流程更偏向使用 `PlayerRangedWeapon`。

敌方投射物相关文件包括：

- `Assets/Scripts/Arrow.cs`：弓箭手箭矢，命中墙或目标后爆炸/销毁。
- `Assets/Scripts/WizardBullet.cs`：法师弹幕。
- `Assets/Scripts/DarkFairySpell.cs`：Boss 落点法术。
- `Assets/Scripts/DarkFairyProjectile.cs`：Boss 召唤物/追踪投射物。
- `Assets/Scripts/IPlayerProjectileBlocker.cs`：盾兵阻挡玩家投射物的接口。

## 5. 敌人系统

最终版本中敌人分为传统脚本敌人和状态机敌人。

传统敌人：

- `Assets/Scripts/Enemy.cs`：早期通用敌人逻辑。
- `Assets/Scripts/Bat.cs`：蝙蝠行为。
- `Assets/Scripts/Wizard.cs`：法师远程行为，最终已加入站位距离、视线检查和寻路。

状态机敌人：

- `Assets/Scripts/StatefulEnemy.cs`
- `Assets/Scripts/SkeletonEnemy.cs`
- `Assets/Scripts/ArcherEnemy.cs`
- `Assets/Scripts/SkeletonShieldGuardEnemy.cs`

`StatefulEnemy.cs` 集中了最终敌人系统的核心能力：

- `TileAStarPathfinder`：基于 Tilemap 的 A* 寻路，使用 `RoundTerrainManager` 判断格子是否可走。
- `EnemyTacticalPositioning`：敌人视线检测、撤退点、近战分位点、远程站位评分、Boss 传送点。
- `EnemyPathAgent`：路径重建、路径跟随、卡住检测、敌群分离和调试路径绘制。
- `StatefulEnemy`：公共状态机、血量、受伤、攻击、死亡、掉落物、计分。

具体敌人差异：

- `SkeletonEnemy.cs`：近战敌人，会尝试移动到玩家周围的近战槽位，避免全部挤在玩家中心。
- `ArcherEnemy.cs`：远程敌人，会保持距离，视线被墙挡住时重新找射击点。
- `SkeletonShieldGuardEnemy.cs`：盾兵会冲刺、阻挡玩家投射物，并且冲刺前检查视线，避免隔墙冲刺。
- `Wizard.cs`：法师保持施法距离，不会在站位冷却期间继续贴近玩家。

## 6. Boss 系统

Dark Fairy Boss 是最终版本的 Boss，核心文件：

- `Assets/Scripts/DarkFairyBoss.cs`
- `Assets/Scripts/DarkFairySpell.cs`
- `Assets/Scripts/DarkFairyProjectile.cs`
- `Assets/Prefabs/Enemies/DarkFairyBoss.prefab`
- `Assets/Resources/Enemies/DarkFairy/`

`DarkFairyBoss.cs` 使用内部 `BossState` 管理行为，包括 Idle、Move、TeleportOut、TeleportIn、SpellCast、CloseAttack、Summon、Transform、Hurt、Die。Boss 默认血量较高，`phaseTwoHealthRatio` 决定二阶段阈值。进入二阶段后会切换到 Phase2 动画资源，并提高召唤和强攻击行为的存在感。

Boss 的几个关键点：

- 运行时创建屏幕顶部 Boss 血条，并在受伤后调用 `UpdateHealthBar()`。
- `TakenDamage()` 中检查二阶段阈值，触发 Transform 状态。
- `MoveToPreferredDistance()` 使用路径代理保持和玩家的战斗距离。
- `TeleportAroundTarget()` 选择可走传送点，避免传送进墙里。
- `SpawnSpellAbovePlayer()` 生成延迟命中的落点法术。
- `SummonSpiritsAbovePlayer()` 在二阶段召唤 Dark Fairy spirit。

## 7. 地形生成系统

`Assets/Scripts/RoundTerrainManager.cs` 是随机地形和可走性判断的核心。它管理 Ground、Wall、Obstacles 三类 Tilemap，并在每一波生成不同的墙体布局。

地形生成的关键设计：

- 使用 `minimumWalkGapTiles` 保证墙体之间至少保留通行空间。
- 使用 `enableConnectivityValidation` 保证障碍物不会把可走区域切断。
- 使用 `BuildLineShape`、`BuildLShape`、`BuildCrossShape`、`BuildUShape`、`BuildRuinClusterShape`、`BuildParallelRibsShape`、`BuildStepShape`、`BuildTShape`、`BuildBrokenLineShape` 等方法生成多样墙体。
- 使用 `GetPlayableCellBounds()`、`WorldToPlayableCell()`、`IsCellWalkable()`、`IsWorldPositionWalkable()` 为敌人寻路和波次生成提供统一接口。

这套系统解决了两个问题：第一，地图看起来不再只是简单随机块；第二，敌人 AI 能通过同一套可走性接口判断路线，不容易卡在墙里。

## 8. 波次与生成系统

`Assets/Scripts/EnemyManager.cs` 管理敌人波次。它负责选择 wave prefab、生成位置、波间倒计时、最终 Boss 波和胜利判断。

关键行为：

- `SpawnInitialWave()` 生成第一波。
- `SpawnNextWave()` 在当前波清空后进入下一波。
- `ChooseSpawnPosition()` 选择远离玩家且地形安全的位置。
- `StabilizeWaveSpawn()` 对生成后的整组敌人做二次稳定。
- `RepositionInvalidEnemiesInsidePlayableArea()` 把刷出可玩区域外的敌人移动回最近可走格。
- `TriggerVictory()` 在最终波结束后触发胜利。

波次 prefab 位于：

- `Assets/Prefabs/Enemy Wave 1.prefab`
- `Assets/Prefabs/Enemy Wave 2.prefab`
- `Assets/Prefabs/Enemy Wave 3.prefab`
- `Assets/Prefabs/Enemy Wave 4.prefab`
- `Assets/Prefabs/Enemy Wave Boss.prefab`

## 9. 掉落物与强化系统

掉落物系统由数据和行为两部分组成：

- `Assets/Scripts/DropItemData.cs`：定义掉落物类型、数值、持续时间和显示数据。
- `Assets/Scripts/DropItem.cs`：处理吸附、拾取、动画和实际效果。
- `Assets/Prefabs/Drops/`：四类掉落物 prefab。

四类最终掉落物：

| 掉落物 | prefab | 效果 |
| --- | --- | --- |
| 回血 | `DropItem_Health.prefab` | 恢复玩家生命值。 |
| 速度提升 | `DropItem_SpeedBoost.prefab` | 临时提高玩家移动速度。 |
| 伤害/范围强化 | `DropItem_DamageBoost.prefab` | 提高伤害，扩大近战范围，远程变三连发，并播放强化视觉。 |
| 护盾 | `DropItem_Shield.prefab` | 临时开启护盾，吸收或抵消受伤。 |

敌人死亡后的掉落入口主要在 `StatefulEnemy.TrySpawnDrop()`，这样新增状态机敌人时能自动接入掉落系统。

## 10. 分数与 UI 系统

`Assets/Scripts/ScoreManager.cs` 负责分数和连击。敌人死亡时调用 `RegisterKill(basePoints)`，根据连击数计算倍率，再更新当前分数。

`Assets/Scripts/UIManager.cs` 负责 HUD 和战斗 UI。最终布局：

- 左上角显示分数。
- 右上角显示玩家心形血量。
- 屏幕上方中央显示 Boss 血条。
- 波次间显示倒计时。
- 游戏结束和胜利时显示对应界面。

视觉反馈相关脚本：

- `Assets/Scripts/DamageNum.cs`：伤害数字。
- `Assets/Scripts/ScreenFX.cs`：屏幕反馈。
- `Assets/Scripts/PlayerBoostVisual.cs`：强化光环。
- `Assets/Scripts/PlayerShield.cs`：护盾视觉。
- `Assets/Scripts/PooledEffect.cs`：对象池特效生命周期。

## 11. 最终版本的数据流

一次普通战斗的数据流可以这样理解：

1. 玩家输入由 `PlayerMovement`、`PlayerAttack`、`PlayerRangedWeapon` 读取。
2. 武器脚本生成斩击或子弹，并检测敌人 `ITakenDamage`。
3. 敌人扣血后进入 Hurt 或 Die 状态。
4. 敌人死亡时注册分数、播放爆炸、尝试掉落。
5. 掉落物被玩家拾取后调用玩家强化、回血、速度或护盾组件。
6. UIManager 和 ScoreManager 更新屏幕显示。
7. EnemyManager 检测当前 wave 是否清空，进入下一波或触发胜利。

Boss 战的数据流类似，但 Boss 自己维护血条、阶段转换、召唤物和法术命中。

## 12. 构建与验证

推荐命令：

```powershell
dotnet build Assembly-CSharp.csproj --no-restore
```

推荐 Unity 手动验证：

1. 打开 `Assets/Scenes/00_Main.unity`。
2. 进入 Play Mode。
3. 检查玩家移动、近战、远程、武器切换。
4. 检查四类掉落物是否生成并生效。
5. 检查敌人能绕开墙体，不会大量卡墙。
6. 检查弓箭手、法师、盾兵、骷髅的差异化行为。
7. 检查 Boss 血条、二阶段、召唤、施法和死亡胜利流程。
8. 检查 Unity Console 没有编译错误。

Windows 可执行文件分发时，不应只分发单独 `.exe`。Unity Windows 构建通常需要同时包含 `.exe`、`*_Data/` 文件夹和 Unity 运行时相关文件。应将整个构建输出目录压缩后分发。
