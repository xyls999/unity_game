// 代码说明：区域触发/范围辅助脚本：用于场景中的范围检测或区域行为。
// 所在路径：Assets\Scripts\Area.cs
using System.Collections;
using System.Collections.Generic;
using UnityEngine;

/// <summary>
/// 通用范围触发器：把“进入区域”转换为一次 ITakenDamage 伤害结算。
/// 设计上不直接依赖 PlayerHealth，方便玩家、召唤物或其他实现同一接口的对象复用。
/// </summary>
public class Area : MonoBehaviour
{
    // 玩家进入区域时播放的命中特效；仅作为视觉反馈，不参与伤害计算。
    public GameObject bulletEffect;

    /// <summary>
    /// 只在 Player 进入触发器时生效，并通过 isAttack 防止同一段区域伤害重复命中。
    /// </summary>
    private void OnTriggerEnter2D(Collider2D other)
    {
        // Tag 名称参与场景对象匹配，不能本地化。
        if (!other.CompareTag("Player"))
            return;

        ITakenDamage damageable = other.GetComponent<ITakenDamage>();
        if (damageable == null || damageable.isAttack)
            return;

        // 区域命中时先生成特效和镜头震动，再通过统一受伤接口扣血。
        if (bulletEffect != null)
            Instantiate(bulletEffect, transform.position, Quaternion.identity);

        CameraController cameraController = FindObjectOfType<CameraController>();
        if (cameraController != null)
            cameraController.CameraShake(0.5f);

        damageable.TakenDamage(1);
    }
}
