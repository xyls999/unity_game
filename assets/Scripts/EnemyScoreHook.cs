// 代码说明：敌人计分挂钩：为特殊敌人补充分数注册入口。
// 所在路径：Assets\Scripts\EnemyScoreHook.cs

using UnityEngine;

/// <summary>
/// 挂在敌人预制体上，敌人死亡时自动注册击杀分数。
/// 无需修改敌人脚本，利用 OnDestroy 自动触发。
/// StatefulEnemy 已经内置计分时不要重复挂载，避免一次死亡累计两份分数。
/// </summary>
public class EnemyScoreHook : MonoBehaviour
{
    [Header("分数设置")]
    [SerializeField] private int pointValue = 100;

    void OnDestroy()
    {
        // 兜底 Hook 只依赖 ScoreManager 单例，适合旧脚本直接 Destroy(gameObject) 的死亡流程。
        // 适配没有继承 StatefulEnemy 的特殊敌人，在销毁时补记击杀分。
        if (ScoreManager.instance != null)
        {
            ScoreManager.instance.RegisterKill(pointValue);
        }
    }
}
