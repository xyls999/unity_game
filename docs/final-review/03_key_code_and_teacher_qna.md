# 重点代码讲解与答辩问题预测

本文档用于答辩复习。每个问题都附带关键路径，回答时可以直接打开对应文件说明实现。

## 重点代码 1：敌人状态机与公共死亡流程

路径：`Assets/Scripts/StatefulEnemy.cs`

`StatefulEnemy` 统一处理血量、攻击、受伤、死亡、掉落物和计分。普通骷髅、弓箭手、盾兵都继承它，因此新增敌人时不用重复写死亡、掉落和计分逻辑。`RegisterScore()` 防止重复计分，`TrySpawnDrop()` 防止死亡动画或销毁流程中重复生成掉落物。

老师可能问：为什么不每个敌人单独写死亡逻辑？
答：公共死亡流程容易遗漏计分和掉落物，抽到基类后可以保证新增敌人也自动遵守同一套规则，降低 bug 概率。

## 重点代码 2：敌人寻路与防卡墙

路径：`Assets/Scripts/StatefulEnemy.cs`

`TileAStarPathfinder` 使用 Tilemap 网格做 A* 寻路，`EnemyPathAgent` 负责路径跟随、定时重新寻路、卡住检测和敌人分离。`EnemyTacticalPositioning` 提供视线检测、近战分位、远程站位评分。最终效果是敌人不再只用 `Vector2.MoveTowards` 直线撞墙，而是尽量沿可走格子绕行。

老师可能问：敌人为什么不会一直卡在墙上？
答：敌人每隔 `repathInterval` 重新计算路径；如果 `stuckCheckInterval` 内移动距离低于阈值，会主动重建路径；下一步不可走时会放弃当前路径并重新寻找。

## 重点代码 3：随机地形与通行验证

路径：`Assets/Scripts/RoundTerrainManager.cs`

地形系统会在每波切换时生成墙体和障碍物。关键参数包括 `minimumWalkGapTiles`、`enableConnectivityValidation`、`obstacleClearanceTiles` 和 `maxPlacementAttempts`。生成前后会检查可走格子、边界、障碍物间距和连通性。

老师可能问：如何保证骷髅怪不会被墙卡住？
答：地形层面保留至少两格以上通行间隙；寻路层面又通过 `IsWorldPositionWalkable` 和 `IsCellWalkable` 避开墙体。两层一起保证生成合理、移动也能绕路。

## 重点代码 4：波次生成和敌人出生点修正

路径：`Assets/Scripts/EnemyManager.cs`

`EnemyManager` 根据当前波次选择敌人 prefab，并通过 `ChooseSpawnPosition()`、`StabilizeWaveSpawn()`、`RepositionInvalidEnemiesInsidePlayableArea()` 修正生成位置。它会参考玩家距离和 `RoundTerrainManager` 的可玩区域边界，避免敌人刷在墙体或地图外。

老师可能问：后面几张地图为什么不会把敌人刷到方形区域外？
答：生成前会用 playable bounds 限制 wave root，生成后还会扫描子敌人位置，不合法的敌人会被重新放到最近可走格子。

## 重点代码 5：Dark Fairy Boss 二阶段

路径：`Assets/Scripts/DarkFairyBoss.cs`

Boss 使用内部 `BossState` 管理 Idle、Move、Teleport、SpellCast、CloseAttack、Summon、Transform、Hurt、Die 等状态。`phaseTwoHealthRatio` 决定二阶段阈值，血量低于阈值后切换二阶段动画和行为。二阶段会提高召唤权重，使用 Phase2 资源路径，并显示红色血条。

老师可能问：Boss 二阶段如何触发？
答：`TakenDamage()` 中扣血后检查 `GetPhaseTwoThreshold()`，当当前血量小于等于阈值且还没进入二阶段时，切换到 Transform 状态，之后启用 Phase2 行为。

## 重点代码 6：Boss 法术和墙体阻挡

路径：`Assets/Scripts/DarkFairySpell.cs`

Boss 法术不是生成后立刻伤害，而是按动画进度触发 impact。`impactNormalizedTime` 控制命中帧，`ApplyImpact()` 在半径内查找玩家，`IsBlockedByWall()` 用射线检测墙体，避免隔墙伤害。

老师可能问：为什么 Boss 法术看起来和伤害时机一致？
答：伤害绑定到动画归一化时间，而不是 `Start()` 立刻结算，所以视觉落点和实际命中时机更一致。

## 重点代码 7：远程武器和强化三连发

路径：`Assets/Scripts/PlayerRangedWeapon.cs`

远程武器支持对象池、射击冷却、输入缓存、鼠标方向瞄准和射击反馈。普通状态发一颗子弹；伤害强化时，`damageBoostActive` 触发三发散射，角度由 `boostedSpreadAngle` 控制。

老师可能问：为什么三颗强化子弹都能造成伤害？
答：每颗子弹都会通过 `ConfigureShot()` 独立配置 `PlayerProjectile` 的方向、伤害和命中参数，不共享单个伤害状态。

## 重点代码 8：伤害强化如何联动近战和远程

路径：`Assets/Scripts/PlayerDamageBoost.cs`

`ApplyDamageBoost()` 开启 10 秒左右的强化协程，设置 `DamageMultiplier`，同时调用 `ApplyWeaponBoost(true)`。该方法会通知 `PlayerRangedWeapon` 和近战 `Slash`，让远程发射三连发、近战范围和表现同步增强。

老师可能问：强化为什么不只写在 GameManager？
答：`GameManager` 可以保存全局倍率，但具体表现属于武器组件。把表现交给 `PlayerRangedWeapon` 和 `Slash`，可以减少全局类对具体武器细节的依赖。

## 重点代码 9：近战清除敌方子弹

路径：`Assets/Scripts/Slash.cs`

近战攻击除了造成伤害，还能触发范围检测清除一定范围内的敌方投射物，并播放爆炸效果。强化状态下清除范围和近战表现会扩大。

老师可能问：为什么近战可以清子弹？
答：这是为了提高近战武器的防御价值，让玩家在远程弹幕中有主动反制手段，而不是只能躲避。

## 重点代码 10：四类掉落物

路径：`Assets/Scripts/DropItem.cs`、`Assets/Scripts/DropItemData.cs`、`Assets/Prefabs/Drops/`

掉落物使用数据驱动方式。`DropItemData` 定义类型、数值、持续时间和图标，`DropItem` 负责靠近吸附、拾取动画和调用具体效果。当前四类 prefab 是回血、速度提升、伤害/范围提升、护盾。

老师可能问：新增一种掉落物要改哪里？
答：增加 prefab 和 `DropItemData`，如果是新效果类型，需要在 `DropItem.ApplyEffect()` 中增加对应分支；如果复用已有类型，只需要配置数据。

## 重点代码 11：分数和连击

路径：`Assets/Scripts/ScoreManager.cs`

`ScoreManager` 使用单例保存当前分数、连击数和连击计时器。敌人死亡时调用 `RegisterKill(basePoints)`，根据 `GetComboMultiplier()` 计算倍率。UI 从 `ScoreManager` 读取并显示分数。

老师可能问：为什么后续新增小怪也能加分？
答：状态机敌人死亡流程统一调用 `RegisterScore()`；非状态机敌人可以通过 `EnemyScoreHook` 补齐同一套计分入口。

## 重点代码 12：UI 管理

路径：`Assets/Scripts/UIManager.cs`

`UIManager` 负责玩家 HUD、分数、血量、倒计时、游戏结束和胜利界面。最终版中分数移动到左上角，玩家心形血量保留在右上角，Boss 血条由 Boss 脚本运行时创建在屏幕上方中央。

老师可能问：为什么 Boss 血条不放在普通 UIManager 里？
答：Boss 只有最终波次出现，血条的生命周期和 Boss 一致。由 Boss 自己创建和销毁，可以避免普通关卡中 UIManager 维护不存在的 Boss 状态。

## 高频答辩问题预测

### Q1：这个项目的核心玩法循环是什么？

玩家进入 `00_Main` 后，系统生成敌人波次；玩家使用近战和远程武器击败敌人；敌人死亡给分并可能掉落强化；每波结束后地形变化并进入下一波；最终波生成 Dark Fairy Boss；击败 Boss 后触发胜利 UI。

关键路径：`Assets/Scenes/00_Main.unity`、`Assets/Scripts/EnemyManager.cs`、`Assets/Scripts/GameManager.cs`

### Q2：项目里最复杂的系统是什么？

最终版本中最复杂的是敌人 AI 与地形系统的结合。地形负责生成可走地图，敌人 AI 负责基于 Tilemap 寻路、站位、视线和避让。两者通过 `RoundTerrainManager` 的可走性接口连接。

关键路径：`Assets/Scripts/RoundTerrainManager.cs`、`Assets/Scripts/StatefulEnemy.cs`

### Q3：为什么要做对象池？

子弹和特效在战斗中生成频率高，如果频繁 Instantiate/Destroy，会造成 GC 和卡顿。对象池复用已有对象，可以降低运行时开销。

关键路径：`Assets/Scripts/ObjectPool.cs`、`Assets/Scripts/PlayerRangedWeapon.cs`

### Q4：如何保证最终版本稳定？

代码层面通过空引用保护、统一死亡流程、生成点修正、墙体碰撞检查和寻路 fallback 提高稳定性。验证层面使用 `dotnet build Assembly-CSharp.csproj --no-restore` 检查 C# 编译，并在 Unity Play Mode 中检查波次、掉落、UI、Boss 和 Console。

关键路径：`README.md`、`Assets/Scripts/EnemyManager.cs`、`Assets/Scripts/StatefulEnemy.cs`

### Q5：如果继续开发，下一步优化什么？

可以继续优化三类内容：第一，给敌人加入更细的行为权重和协作；第二，给地形生成增加可视化调试工具；第三，补充 Unity Test Framework 的 EditMode/PlayMode 自动化测试。

关键路径：`Packages/manifest.json`、`Assets/Scripts/StatefulEnemy.cs`、`Assets/Scripts/RoundTerrainManager.cs`
