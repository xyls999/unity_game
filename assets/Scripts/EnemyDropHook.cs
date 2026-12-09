// 代码说明：敌人掉落挂钩：为非统一状态机敌人补充死亡掉落入口。
// 所在路径：Assets\Scripts\EnemyDropHook.cs

using UnityEngine;

/// <summary>
/// 挂在敌人预制体上，敌人死亡时概率掉落道具。
/// 无需修改敌人脚本，利用 OnDestroy 自动触发。
/// 主要用于未接入 StatefulEnemy 内置掉落流程的旧敌人或特殊召唤物。
/// </summary>
public class EnemyDropHook : MonoBehaviour
{
    [Header("掉落设置")]
    [SerializeField] private float dropChance = 0.5f;
    [SerializeField] private GameObject[] dropPrefabs;

    void OnDestroy()
    {
        // OnDestroy 无法区分“被击杀”和“场景卸载”，因此只适合挂在确实需要兜底掉落的敌人对象上。
        if (dropPrefabs == null || dropPrefabs.Length == 0) return;

        if (Random.value <= dropChance)
        {
            int index = Random.Range(0, dropPrefabs.Length);
            Instantiate(dropPrefabs[index], transform.position, Quaternion.identity);
        }
    }
}
