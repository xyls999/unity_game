// 代码说明：销毁辅助脚本：按时间或条件销毁临时对象。
// 所在路径：Assets\Scripts\Destroyer.cs
using System.Collections;
using System.Collections.Generic;
using UnityEngine;

/// <summary>
/// 一次性对象的延迟销毁器。
/// 与 PooledEffect 的区别是：本脚本用于不回收的临时对象，生命周期结束后直接 Destroy。
/// </summary>
public class Destroyer : MonoBehaviour
{
    // 临时物体的存活时间，常用于非池化特效、残留碰撞体或一次性提示物。
    [SerializeField] private float lifeTimer;

    private void Start()
    {
        // 在 Start 中注册延迟销毁，避免 Update 里持续计时带来的额外开销。
        Destroy(gameObject, lifeTimer);
    }
}
